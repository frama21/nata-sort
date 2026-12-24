#!/usr/bin/env bash
# Inner build, runs INSIDE the emscripten image (see build.sh): /in tarball, /recipe this folder (ro), /out the vendor folder.
# LGPL 2.1 configuration only: never add --enable-gpl, --enable-nonfree or --enable-version3.
set -euo pipefail

WORK=/tmp/nata-video-build # fixed path: it ends up in the binary, so it must not vary
mkdir -p "$WORK" && cd "$WORK"
tar xf /in/ffmpeg.tar.xz
cd "ffmpeg-$VERSION"

# Size: libavutil's double and int32 transforms (~900 KB of code) serve no decoder built here; a missing one would
# make that decoder fail to open, which check.mjs shows.
sed -i '/^    ff_tx_codelet_list_double_c,$/d; /^    ff_tx_codelet_list_int32_c,$/d' libavutil/tx.c

list() { echo "$@" | tr -s ' \n' ',' | sed 's/,$//'; }
DEMUXERS=$(list avi asf flv live_flv mpegps mpegts mpegvideo m4v h264 hevc vc1 vc1t mxf matroska mov ogg dv)
PARSERS=$(list aac aac_latm ac3 amr dca dnxhd dvaudio flac h261 h263 h264 hevc mjpeg mlp mpeg4video mpegaudio mpegvideo \
  opus vc1 vorbis vp3 vp8 vp9)
BSFS=$(list extract_extradata vp9_superframe_split)
# Codecs under patents still in force, declared or unclear (for Google's VP8/VP9: the grant covers its own code, not
# FFmpeg's), have NO decoder here: the user's device decodes them (WebCodecs,
# <video>). Their demuxers and parsers stay, for containers, sizes and codec strings. Checked below.
OUT='H264|HEVC|AAC|AAC_FIXED|AAC_LATM|DCA|TRUEHD|MLP|QCELP|VC1|VC1IMAGE|WMV3|WMV3IMAGE|WMAPRO|WMAVOICE|WMALOSSLESS|PRORES_RAW|DNXHD|LIBDE265|OPUS|LIBOPUS|VP8|VP9|LIBVPX_VP8|LIBVPX_VP9|CFHD|AV1|LIBDAV1D|LIBAOM_AV1'
DECODERS=$(list vp3 vp4 vp5 vp6 vp6a vp6f theora mpeg1video mpeg2video mpeg4 msmpeg4v1 msmpeg4v2 msmpeg4v3 \
  wmv1 wmv2 h261 h263 h263i h263p flv flashsv2 mjpeg mjpegb jpeg2000 dvvideo \
  prores cinepak indeo2 indeo3 indeo4 indeo5 svq1 svq3 rawvideo huffyuv ffvhuff ffv1 utvideo v210 msvideo1 msrle qtrle rpza \
  mp1 mp2 mp3 mp3adu mp3on4 ac3 eac3 wmav1 wmav2 vorbis flac alac \
  amrnb amrwb nellymoser qdm2 qdmc mace3 mace6 gsm gsm_ms dvaudio truespeech \
  pcm_alaw pcm_mulaw pcm_bluray pcm_dvd pcm_f32be pcm_f32le pcm_f64be pcm_f64le pcm_lxf pcm_s8 pcm_s8_planar pcm_u8 \
  pcm_s16be pcm_s16be_planar pcm_s16le pcm_s16le_planar pcm_s24be pcm_s24le pcm_s24le_planar pcm_s24daud pcm_s32be pcm_s32le \
  pcm_s32le_planar pcm_s64be pcm_s64le pcm_u16be pcm_u16le pcm_u24be pcm_u24le pcm_u32be pcm_u32le \
  adpcm_ima_wav adpcm_ima_qt adpcm_ima_amv adpcm_ima_dk3 adpcm_ima_dk4 adpcm_ms adpcm_swf adpcm_yamaha adpcm_g722 adpcm_g726 \
  adpcm_g726le adpcm_ct)

emconfigure ./configure \
  --target-os=none --arch=wasm32 --enable-cross-compile \
  --cc=emcc --cxx=em++ --ar=emar --ranlib=emranlib --nm=emnm \
  --disable-autodetect --disable-doc --disable-programs --disable-network --disable-avdevice --disable-avfilter \
  --disable-pthreads --disable-stripping --disable-debug --disable-everything \
  --enable-demuxer="$DEMUXERS" --enable-parser="$PARSERS" --enable-bsf="$BSFS" --enable-decoder="$DECODERS" \
  --optflags=-Os --extra-cflags=-msimd128 >/dev/null
grep -E '^#define (CONFIG_GPL|CONFIG_NONFREE|CONFIG_VERSION3|HAVE_SIMD128) ' config.h config_components.h 2>/dev/null || true
if grep -E "define CONFIG_($OUT)_DECODER 1" config_components.h; then echo "a decoder NATA must not ship is configured" >&2; exit 1; fi
grep -q '#define CONFIG_GPL 0' config.h && grep -q '#define CONFIG_NONFREE 0' config.h && grep -q '#define CONFIG_VERSION3 0' config.h
emmake make -j4 >/dev/null

# Size against speed: everything is -Os (a third smaller), only the picture decoding kernels are rebuilt with -O2, which
# measured as fast as -O3 everywhere. All -Os would lose a third to two thirds of the frame rate.
hot=$(find libavcodec -name '*.o' | grep -E '/(h264|hevc|h26x|vp8|vp9|vp56|vp6|vp3|mpeg4video|mpegvideo|mpeg12|msmpeg4|h263|ituh263|vc1|wmv2|prores|dv|dvvideo|mjpeg|jpeglsdec|cabac|cavlc|simple_idct|[a-z0-9]*dsp[a-z0-9_]*|qpel[a-z]*|hpel[a-z]*|h264qpel|h264pred|videodsp|pred|filter|cu|refs|mvs|dsp_init|idct|sao|intra|inter|recon|data)[a-z0-9_]*\.o$')
rm $hot
emmake make -j4 ECFLAGS=-O2 $hot >/dev/null
emmake make -j4 >/dev/null

emcc /recipe/nata_video.c -I. -O3 -msimd128 -Wall \
  libavformat/libavformat.a libavcodec/libavcodec.a libswscale/libswscale.a libswresample/libswresample.a libavutil/libavutil.a \
  -o "$WORK/nata-video.mjs" \
  -sMODULARIZE -sEXPORT_ES6 -sEXPORT_NAME=createModule -sENVIRONMENT=web,worker -sDYNAMIC_EXECUTION=0 -sFILESYSTEM=0 \
  -sALLOW_MEMORY_GROWTH -sMAXIMUM_MEMORY=2GB -sINITIAL_MEMORY=32MB -sSTACK_SIZE=5MB -sABORTING_MALLOC=0 \
  -sINCOMING_MODULE_JS_API=wasmBinary,print,printErr -sEXPORTED_RUNTIME_METHODS=wasmMemory,UTF8ToString \
  -sEXPORTED_FUNCTIONS=_malloc,_free,_nv_open,_nv_next,_nv_seek,_nv_decode,_nv_close,_nv_decoders

# The public API (api.js) replaces the generated default export.
sed 's/export default createModule;//' "$WORK/nata-video.mjs" >/out/nata-video.mjs
cat /recipe/api.js >>/out/nata-video.mjs
install -m 644 "$WORK/nata-video.wasm" /out/nata-video.wasm
install -m 644 /recipe/nata-video.d.mts /out/nata-video.d.mts
install -m 644 COPYING.LGPLv2.1 /out/COPYING.LGPLv2.1
install -m 644 LICENSE.md /out/LICENSE.FFmpeg.md
cat >/out/NOTICE.txt <<NOTE
nata-video.wasm contains the FFmpeg $VERSION libraries (libavformat, libavcodec, libswscale, libswresample, libavutil),
(c) the FFmpeg developers, licensed under the GNU Lesser General Public License 2.1 or later (COPYING.LGPLv2.1).
Source: https://ffmpeg.org/releases/ffmpeg-$VERSION.tar.xz, with one change made by the recipe before compiling:
libavutil/tx.c no longer lists its double and int32 transforms (two lines removed, to save room).
Build recipe (rebuild and replace the library): scripts/engines/video/
No decoder is included for H.264, H.265, AAC, DTS, TrueHD/MLP, QCELP, VC-1/WMV9, WMA Pro/Lossless/Voice, DNxHD,
CineForm, VP8, VP9, AV1 or Opus: the user's device decodes those (where it can).
NOTE
echo "built $(wc -c </out/nata-video.wasm) byte wasm"
