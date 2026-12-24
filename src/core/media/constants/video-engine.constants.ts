/** Containers the browsers do not open: playing them natively is not even tried. */
export const NEEDS_VIDEO_ENGINE = /\.(avi|wmv|flv|mpe?g|mpe|vob|ts|mts|m2ts|mxf)$/i

/** The codec names a user knows, for the message about one this device cannot decode; others are shown in capitals. */
export const CODEC_NAMES: Record<string, string> = {
  h264: "H.264",
  hevc: "HEVC",
  aac: "AAC",
  aac_latm: "AAC",
  vc1: "VC-1",
  wmv3: "WMV 9",
  wmapro: "WMA Pro",
  wmavoice: "WMA Voice",
  wmalossless: "WMA Lossless",
  prores: "ProRes",
  dnxhd: "DNxHD",
  amr_nb: "AMR",
  amr_wb: "AMR-WB",
  av1: "AV1",
  vp8: "VP8",
  vp9: "VP9",
  opus: "Opus",
  cfhd: "CineForm",
  qcelp: "QCELP",
  dca: "DTS",
  truehd: "TrueHD"
}

/** The codec names the metadata panel shows, by the engine's short name; others are shown in capitals. */
export const CODEC_LABELS: Record<string, string> = {
  h264: "AVC",
  h265: "HEVC",
  mpeg1video: "MPEG Video",
  mpeg2video: "MPEG Video",
  mpeg4: "MPEG-4 Visual",
  mp3: "MPEG Audio",
  mp2: "MPEG Audio",
  vorbis: "Vorbis",
  opus: "Opus",
  prores: "ProRes",
  dnxhd: "DNxHD",
  amr_nb: "AMR",
  amr_wb: "AMR-WB",
  vc1: "VC-1",
  wmv3: "VC-1",
  wmav2: "WMA"
}
