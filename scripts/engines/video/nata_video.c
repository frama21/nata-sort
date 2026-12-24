/* NATA video engine: the thin layer between FFmpeg's libraries and api.js. One Ctx per open file; synchronous. */
#include <emscripten.h>
#include <libavcodec/avcodec.h>
#include <libavformat/avformat.h>
#include <libavutil/avstring.h>
#include <libavutil/display.h>
#include <libavutil/imgutils.h>
#include <libavutil/intreadwrite.h>
#include <libavutil/opt.h>
#include <libavutil/pixdesc.h>
#include <libswresample/swresample.h>
#include <libswscale/swscale.h>
#include <math.h>

#define IO_SIZE (512 * 1024)
#define MAX_PIXELS 100000000LL

EM_JS(int, js_read, (int id, uint8_t *dst, double pos, int len), { return Module["read"](id, dst, pos, len); });
EM_JS(void, js_info, (const char *container, double duration, double bitrate, int video, int audio), {
  Module["onInfo"](UTF8ToString(container), duration, bitrate, video, audio);
});
EM_JS(void, js_tag, (const char *key, const char *value), { Module["onTag"](UTF8ToString(key), UTF8ToString(value)); });
EM_JS(void, js_decoder, (const char *name), { Module["onDecoder"](UTF8ToString(name)); });
EM_JS(void, js_stream, (int index, int video, int decodable, const char *codec, const char *cs, const uint8_t *desc, int desc_size,
                        int w, int h, int dw, int dh, int rotation, double fps, int interlaced, int rate, int channels), {
  Module["onStream"](index, video, decodable, UTF8ToString(codec), UTF8ToString(cs), desc, desc_size, w, h, dw, dh, rotation, fps,
    interlaced, rate, channels);
});
EM_JS(void, js_packet, (int stream, double pts, double dts, double dur, double tb, double start, int key, const uint8_t *data,
                        int size), { Module["onPacket"](stream, pts, dts, dur, tb, start, key, data, size); });
EM_JS(void, js_side, (int type, const uint8_t *data, int size), { Module["onSide"](type, data, size); });
EM_JS(void, js_picture, (double pts, int w, int h, const uint8_t *data, int size, int matrix, int full), {
  Module["onPicture"](pts, w, h, data, size, matrix, full);
});
EM_JS(void, js_sound, (double pts, int rate, int channels, const float *l, const float *r, int samples), {
  Module["onSound"](pts, rate, channels, l, r, samples);
});

typedef struct {
  int id, vi, ai, errors;
  double size, pos, start, vnext, anext;
  int64_t sound_next; /* time of the next sound packet, for those the demuxer leaves untimed */
  int sound_rate;     /* of an AAC sound track without a decoder, else 0; the demuxer may rewrite codecpar */
  AVFormatContext *fmt;
  AVIOContext *io;
  AVCodecContext *dec[2]; /* video, audio */
  AVPacket *pkt, *held;   /* held: the key packet found by a seek, returned by the next nv_next */
  AVFrame *frame;
  struct SwsContext *sws;
  SwrContext *swr;
  int swr_rate, swr_fmt, swr_channels;
  uint8_t *pic, *tmp;
  unsigned int pic_size, tmp_size;
  float *audio[2];
  unsigned int audio_size[2];
  uint8_t lut[1024]; /* PQ to SDR, 10 bit luma in, 8 bit out */
  int has_lut;
} Ctx;

static int io_read(void *opaque, uint8_t *buf, int len) {
  Ctx *c = opaque;
  if (c->pos >= c->size) return AVERROR_EOF;
  int n = js_read(c->id, buf, c->pos, (int)FFMIN((double)len, c->size - c->pos));
  if (n <= 0) return n < 0 ? AVERROR(EIO) : AVERROR_EOF;
  c->pos += n;
  return n;
}

static int64_t io_seek(void *opaque, int64_t offset, int whence) {
  Ctx *c = opaque;
  if (whence & AVSEEK_SIZE) return (int64_t)c->size;
  whence &= ~AVSEEK_FORCE;
  double to = whence == SEEK_CUR ? c->pos + offset : whence == SEEK_END ? c->size + offset : (double)offset;
  if (to < 0) return AVERROR(EINVAL);
  c->pos = to;
  return (int64_t)to;
}

/* ---- stream description ---- */

/* The first NAL of the wanted type in an Annex B buffer, emulation prevention removed, into out. Returns its length. */
static int find_nal(const uint8_t *d, int size, int hevc, int type, uint8_t *out, int max) {
  for (int i = 0; i + 4 < size; i++) {
    if (d[i] || d[i + 1] || d[i + 2] != 1) continue;
    int t = hevc ? (d[i + 3] >> 1) & 63 : d[i + 3] & 31;
    if (t != type) continue;
    int n = 0, zeros = 0;
    for (int j = i + 3; j < size && n < max; j++) {
      if (zeros >= 2 && d[j] == 3) { zeros = 0; continue; }
      zeros = d[j] ? 0 : zeros + 1;
      out[n++] = d[j];
    }
    return n;
  }
  return 0;
}

static void hevc_string(char *out, int max, const char *tag, const uint8_t *ptl) {
  /* ptl: profile_space/tier/idc, 4 compatibility bytes, 6 constraint bytes, level */
  uint32_t compat = AV_RB32(ptl + 1), rev = 0;
  for (int i = 0; i < 32; i++) rev |= ((compat >> i) & 1) << (31 - i);
  const char *space = ptl[0] >> 6 == 1 ? "A" : ptl[0] >> 6 == 2 ? "B" : ptl[0] >> 6 == 3 ? "C" : "";
  int n = snprintf(out, max, "%s.%s%d.%X.%c%d", tag, space, ptl[0] & 31, rev, ptl[0] & 32 ? 'H' : 'L', ptl[11]);
  int last = 10;
  while (last >= 5 && !ptl[last]) last--;
  for (int i = 5; i <= last && n < max; i++) n += snprintf(out + n, max - n, ".%02X", ptl[i]);
}

/* WebCodecs codec string and description; empty string = none. flac_desc must hold 42 bytes. */
static void web_codec(const AVCodecParameters *p, char *s, int max, const uint8_t **desc, int *desc_size, uint8_t *flac_desc) {
  const uint8_t *e = p->extradata;
  int n = p->extradata_size;
  uint8_t nal[64] = {0};
  s[0] = 0;
  *desc = NULL;
  *desc_size = 0;
#define DESC() (*desc = e, *desc_size = n)
  switch (p->codec_id) {
  case AV_CODEC_ID_H264:
    if (n >= 7 && e[0] == 1) { DESC(); snprintf(s, max, "avc1.%02x%02x%02x", e[1], e[2], e[3]); }
    else if (find_nal(e, n, 0, 7, nal, 4) == 4) snprintf(s, max, "avc1.%02x%02x%02x", nal[1], nal[2], nal[3]);
    else if (p->profile > 0 && p->level > 0) snprintf(s, max, "avc1.%02x00%02x", p->profile & 0xff, p->level);
    break;
  case AV_CODEC_ID_HEVC:
    if (n >= 23 && e[0] == 1) { DESC(); hevc_string(s, max, "hvc1", e + 1); }
    else if (find_nal(e, n, 1, 33, nal, 15) == 15) hevc_string(s, max, "hev1", nal + 3);
    break;
  case AV_CODEC_ID_AAC:
    if (n >= 2) DESC();
    snprintf(s, max, "mp4a.40.%d", n >= 2 && e[0] >> 3 != 31 ? e[0] >> 3 : p->profile >= 0 ? p->profile + 1 : 2);
    break;
  case AV_CODEC_ID_MP3: snprintf(s, max, "mp3"); break;
  case AV_CODEC_ID_OPUS: DESC(); snprintf(s, max, "opus"); break;
  case AV_CODEC_ID_VORBIS: DESC(); snprintf(s, max, "vorbis"); break;
  case AV_CODEC_ID_FLAC:
    if (n == 34) {
      memcpy(flac_desc, "fLaC\x80\0\0\x22", 8);
      memcpy(flac_desc + 8, e, 34);
      *desc = flac_desc;
      *desc_size = 42;
      snprintf(s, max, "flac");
    }
    break;
  case AV_CODEC_ID_AC3: snprintf(s, max, "ac-3"); break;
  case AV_CODEC_ID_EAC3: snprintf(s, max, "ec-3"); break;
  case AV_CODEC_ID_VP8: snprintf(s, max, "vp8"); break;
  case AV_CODEC_ID_VP9: {
    const AVPixFmtDescriptor *d = av_pix_fmt_desc_get(p->format);
    /* without a level in the file: the lowest that holds the picture size at 60 fps */
    int64_t luma = (int64_t)p->width * p->height;
    int level = luma <= 36864 ? 10 : luma <= 73728 ? 11 : luma <= 122880 ? 20 : luma <= 245760 ? 21 : luma <= 552960 ? 30 :
                luma <= 983040 ? 31 : luma <= 2228224 ? 41 : luma <= 8912896 ? 51 : 61;
    snprintf(s, max, "vp09.%02d.%02d.%02d", p->profile > 0 ? p->profile : 0, p->level > 0 ? p->level : level,
             d ? d->comp[0].depth : p->profile >= 2 ? 10 : 8);
    break;
  }
  case AV_CODEC_ID_AV1:
    if (n >= 4 && e[0] == 0x81) {
      DESC();
      snprintf(s, max, "av01.%d.%02d%c.%02d", e[1] >> 5, e[1] & 31, e[2] & 0x80 ? 'H' : 'M',
               e[2] & 0x40 ? (e[2] & 0x20 ? 12 : 10) : 8);
    }
    break;
  default: break;
  }
#undef DESC
}

static void emit_stream(Ctx *c, int i, int video) {
  AVStream *st = c->fmt->streams[i];
  AVCodecParameters *p = st->codecpar;
  char cs[64];
  const uint8_t *desc;
  int desc_size, rotation = 0, dw = p->width, dh = p->height;
  uint8_t flac[42];
  web_codec(p, cs, sizeof cs, &desc, &desc_size, flac);
  const AVPacketSideData *sd = av_packet_side_data_get(p->coded_side_data, p->nb_coded_side_data, AV_PKT_DATA_DISPLAYMATRIX);
  if (sd && sd->size >= 36) {
    double ccw = av_display_rotation_get((const int32_t *)sd->data);
    if (!isnan(ccw)) rotation = (((int)lround(-ccw / 90.0) % 4) + 4) % 4 * 90;
  }
  AVRational sar = av_guess_sample_aspect_ratio(c->fmt, st, NULL);
  if (sar.num > 0 && sar.den > 0 && sar.num != sar.den) dw = (int)FFMIN(av_rescale(p->width, sar.num, sar.den), 1 << 20);
  AVRational fr = video ? av_guess_frame_rate(c->fmt, st, NULL) : (AVRational){0, 0};
  js_stream(i, video, avcodec_find_decoder(p->codec_id) != NULL, avcodec_get_name(p->codec_id), cs, desc, desc_size, p->width, p->height, dw, dh, rotation,
            fr.num > 0 && fr.den > 0 ? av_q2d(fr) : 0,
            p->field_order != AV_FIELD_PROGRESSIVE && p->field_order != AV_FIELD_UNKNOWN, p->sample_rate,
            p->ch_layout.nb_channels);
}

static void emit_tags(const AVDictionary *d) {
  const AVDictionaryEntry *e = NULL;
  while ((e = av_dict_iterate(d, e))) js_tag(e->key, e->value);
}

/* ---- what FFmpeg leaves unsaid without a decoder ---- */

#define PROBE_STREAMS 32
typedef struct { int done, width, height, field_order, rate, channels, profile, level, format; AVRational sar; } Probe;

static int lacks_decoder(const AVCodecParameters *p) {
  return (p->codec_type == AVMEDIA_TYPE_VIDEO || p->codec_type == AVMEDIA_TYPE_AUDIO) && !avcodec_find_decoder(p->codec_id);
}

/* A sound track whose rate or channels are unknown (AAC in a transport stream), or H.264/HEVC without avcC/hvcC (the
 * size is then not cropped yet, e.g. 1088 lines in MXF): only the parser can tell. */
static int wants_probe(const AVStream *st) {
  const AVCodecParameters *p = st->codecpar;
  if (!lacks_decoder(p) || st->disposition & AV_DISPOSITION_ATTACHED_PIC) return 0;
  if (p->codec_type == AVMEDIA_TYPE_AUDIO) return !p->sample_rate || !p->ch_layout.nb_channels;
  if (p->codec_id == AV_CODEC_ID_VP9) return p->profile < 0 || p->format < 0; /* for the codec string */
  return (p->codec_id == AV_CODEC_ID_H264 || p->codec_id == AV_CODEC_ID_HEVC) &&
         !(p->extradata_size && p->extradata[0] == 1);
}

static void parse_one(const AVStream *st, const AVPacket *pkt, Probe *out) {
  if (st->codecpar->codec_id == AV_CODEC_ID_AAC) { /* the parser leaves a whole ADTS frame unread: read its header */
    static const int rates[16] = {96000, 88200, 64000, 48000, 44100, 32000, 24000, 22050, 16000, 12000, 11025, 8000, 7350};
    const uint8_t *d = pkt->data;
    if (pkt->size < 7 || d[0] != 0xff || (d[1] & 0xf6) != 0xf0) return;
    int ch = (d[2] & 1) << 2 | d[3] >> 6;
    out->rate = rates[(d[2] >> 2) & 15];
    out->channels = ch == 7 ? 8 : ch;
    out->profile = d[2] >> 6;
    out->level = -99;
    out->done = out->rate > 0 && out->channels > 0;
    return;
  }
  AVCodecParserContext *parser = av_parser_init(st->codecpar->codec_id);
  AVCodecContext *avctx = avcodec_alloc_context3(NULL);
  uint8_t *data;
  int size;
  if (parser && avctx && avcodec_parameters_to_context(avctx, st->codecpar) >= 0) {
    parser->flags |= PARSER_FLAG_COMPLETE_FRAMES;
    av_parser_parse2(parser, avctx, &data, &size, pkt->data, pkt->size, pkt->pts, pkt->dts, pkt->pos);
    out->width = parser->width;
    out->height = parser->height;
    out->field_order = parser->field_order;
    out->rate = avctx->sample_rate;
    out->channels = avctx->ch_layout.nb_channels;
    out->profile = avctx->profile;
    out->level = avctx->level;
    out->format = parser->format;
    out->sar = avctx->sample_aspect_ratio;
    out->done = st->codecpar->codec_type == AVMEDIA_TYPE_VIDEO ? out->width > 0 : out->rate > 0 && out->channels > 0;
  }
  av_parser_close(parser);
  avcodec_free_context(&avctx);
}

/* Reads from the start until every stream that wants it has been parsed. Consumes packets: reopen afterwards. */
static int probe(Ctx *c, Probe *probes) {
  int left = 0;
  for (unsigned i = 0; i < c->fmt->nb_streams && i < PROBE_STREAMS; i++) left += wants_probe(c->fmt->streams[i]);
  if (!left) return 0;
  AVPacket *pkt = av_packet_alloc();
  for (int n = 0; pkt && left && n < 600 && av_read_frame(c->fmt, pkt) >= 0; n++, av_packet_unref(pkt)) {
    unsigned i = pkt->stream_index;
    if (i >= PROBE_STREAMS || probes[i].done || !wants_probe(c->fmt->streams[i])) continue;
    parse_one(c->fmt->streams[i], pkt, &probes[i]);
    left -= probes[i].done;
  }
  av_packet_free(&pkt);
  return 1;
}

static void apply_probe(AVStream *st, const Probe *p) {
  AVCodecParameters *par = st->codecpar;
  if (par->codec_type == AVMEDIA_TYPE_VIDEO) {
    if (p->width > 0 && p->height > 0) {
      par->width = p->width;
      par->height = p->height;
    }
    /* the stream's own pixel aspect beats one a container derived from the uncropped size */
    if (p->sar.num > 0 && p->sar.den > 0) st->sample_aspect_ratio = par->sample_aspect_ratio = p->sar;
    if (par->field_order == AV_FIELD_UNKNOWN) par->field_order = p->field_order;
    if (par->format < 0 && p->done) par->format = p->format;
  } else {
    if (!par->sample_rate) par->sample_rate = p->rate;
    if (!par->ch_layout.nb_channels && p->channels > 0) av_channel_layout_default(&par->ch_layout, p->channels);
  }
  if (par->profile < 0) par->profile = p->profile;
  if (par->level < 0) par->level = p->level;
}

/* The demuxer on c->io from the first byte; 0 when the file is not recognised. */
static int open_input(Ctx *c) {
  if (avio_seek(c->io, 0, SEEK_SET) < 0 || !(c->fmt = avformat_alloc_context())) return 0;
  c->fmt->pb = c->io;
  c->fmt->flags |= AVFMT_FLAG_GENPTS;
  if (avformat_open_input(&c->fmt, NULL, NULL, NULL) < 0) return 0; /* frees fmt on error */
  for (unsigned i = 0; i < c->fmt->nb_streams; i++) { /* AJPG: JPEG pictures behind a short header, unknown to FFmpeg */
    AVCodecParameters *p = c->fmt->streams[i]->codecpar;
    if (p->codec_id == AV_CODEC_ID_NONE && p->codec_tag == MKTAG('A', 'J', 'P', 'G')) p->codec_id = AV_CODEC_ID_MJPEG;
  }
  avformat_find_stream_info(c->fmt, NULL); /* a damaged tail is fine, the streams found so far count */
  return 1;
}

/* ---- lifetime ---- */

/* The names of every decoder built in. NATA ships none for codecs under patents still in force (see build-inner.sh). */
EMSCRIPTEN_KEEPALIVE void nv_decoders(void) {
  void *it = NULL;
  const AVCodec *codec;
  while ((codec = av_codec_iterate(&it)))
    if (av_codec_is_decoder(codec)) js_decoder(codec->name);
}

EMSCRIPTEN_KEEPALIVE void nv_close(Ctx *c) {
  if (!c) return;
  avcodec_free_context(&c->dec[0]);
  avcodec_free_context(&c->dec[1]);
  avformat_close_input(&c->fmt);
  if (c->io) av_freep(&c->io->buffer);
  avio_context_free(&c->io);
  av_packet_free(&c->pkt);
  av_packet_free(&c->held);
  av_frame_free(&c->frame);
  sws_freeContext(c->sws);
  swr_free(&c->swr);
  av_free(c->pic);
  av_free(c->tmp);
  av_free(c->audio[0]);
  av_free(c->audio[1]);
  av_free(c);
}

EMSCRIPTEN_KEEPALIVE Ctx *nv_open(int id, double size) {
  av_log_set_level(AV_LOG_QUIET);
  Ctx *c = av_mallocz(sizeof *c);
  if (!c) return NULL;
  c->id = id;
  c->size = size;
  c->vi = c->ai = -1;
  c->sound_next = AV_NOPTS_VALUE;
  uint8_t *buf = av_malloc(IO_SIZE);
  if (!buf || !(c->io = avio_alloc_context(buf, IO_SIZE, 0, c, io_read, NULL, io_seek))) {
    av_free(buf);
    goto fail;
  }
  if (!open_input(c)) goto fail;
  Probe probes[PROBE_STREAMS] = {0};
  if (probe(c, probes)) {
    avformat_close_input(&c->fmt);
    if (!open_input(c)) goto fail;
    for (unsigned i = 0; i < c->fmt->nb_streams && i < PROBE_STREAMS; i++)
      if (lacks_decoder(c->fmt->streams[i]->codecpar)) apply_probe(c->fmt->streams[i], &probes[i]);
  }
  c->pkt = av_packet_alloc();
  c->held = av_packet_alloc();
  c->frame = av_frame_alloc();
  if (!c->pkt || !c->held || !c->frame) goto fail;
  int v = av_find_best_stream(c->fmt, AVMEDIA_TYPE_VIDEO, -1, -1, NULL, 0);
  if (v >= 0 && c->fmt->streams[v]->disposition & AV_DISPOSITION_ATTACHED_PIC) v = -1;
  int a = av_find_best_stream(c->fmt, AVMEDIA_TYPE_AUDIO, -1, v, NULL, 0);
  /* FFmpeg passes over sound it cannot describe (DTS, LATM) and pictures without a size: still name them. */
  for (unsigned i = 0; i < c->fmt->nb_streams; i++) {
    const AVStream *st = c->fmt->streams[i];
    if (st->disposition & AV_DISPOSITION_ATTACHED_PIC || !lacks_decoder(st->codecpar)) continue;
    if (v < 0 && st->codecpar->codec_type == AVMEDIA_TYPE_VIDEO) v = i;
    if (a < 0 && st->codecpar->codec_type == AVMEDIA_TYPE_AUDIO) a = i;
  }
  c->vi = v < 0 ? -1 : v;
  c->ai = a < 0 ? -1 : a;
  if (a >= 0 && c->fmt->streams[a]->codecpar->codec_id == AV_CODEC_ID_AAC && lacks_decoder(c->fmt->streams[a]->codecpar))
    c->sound_rate = c->fmt->streams[a]->codecpar->sample_rate;
  if (c->vi < 0 && c->ai < 0) goto fail;
  if (c->fmt->start_time != AV_NOPTS_VALUE) c->start = c->fmt->start_time / (double)AV_TIME_BASE;

  char name[32];
  av_strlcpy(name, c->fmt->iformat->name, sizeof name);
  name[strcspn(name, ",")] = 0;
  js_info(name, c->fmt->duration > 0 ? c->fmt->duration / (double)AV_TIME_BASE : 0, (double)c->fmt->bit_rate, c->vi, c->ai);
  emit_tags(c->fmt->metadata);
  for (unsigned i = 0; i < c->fmt->nb_streams; i++) {
    AVStream *st = c->fmt->streams[i];
    int type = st->codecpar->codec_type;
    if ((type == AVMEDIA_TYPE_VIDEO || type == AVMEDIA_TYPE_AUDIO) && !(st->disposition & AV_DISPOSITION_ATTACHED_PIC))
      emit_stream(c, i, type == AVMEDIA_TYPE_VIDEO);
    if ((int)i != c->vi && (int)i != c->ai) st->discard = AVDISCARD_ALL;
  }
  return c;
fail:
  nv_close(c);
  return NULL;
}

/* ---- demux ---- */

/* The next packet of the two chosen streams into c->pkt; 0 at the end. */
static int read_packet(Ctx *c) {
  while (c->errors < 100) {
    int r = av_read_frame(c->fmt, c->pkt);
    if (r == AVERROR_EOF) return 0;
    if (r < 0) { c->errors++; continue; }
    c->errors = 0;
    if ((c->pkt->stream_index == c->vi || c->pkt->stream_index == c->ai) && !(c->pkt->flags & AV_PKT_FLAG_DISCARD)) return 1;
    av_packet_unref(c->pkt);
  }
  return 0;
}

static double ts(int64_t t) { return t == AV_NOPTS_VALUE ? NAN : (double)t; }

EMSCRIPTEN_KEEPALIVE int nv_next(Ctx *c) {
  if (c->held->data) av_packet_move_ref(c->pkt, c->held);
  else if (!read_packet(c)) return 0;
  AVPacket *p = c->pkt;
  AVStream *st = c->fmt->streams[p->stream_index];
  const AVCodecParameters *par = st->codecpar;
  /* Annex B H.264/HEVC whose parameter sets live only in the header (AVI, some MPEG-TS): repeat them on key frames. */
  if (p->flags & AV_PKT_FLAG_KEY && (par->codec_id == AV_CODEC_ID_H264 || par->codec_id == AV_CODEC_ID_HEVC) &&
      par->extradata_size > 4 && !par->extradata[0] && p->size > 4 && !p->data[0] &&
      !(p->size >= par->extradata_size && !memcmp(p->data, par->extradata, par->extradata_size))) {
    int n = par->extradata_size;
    if (av_grow_packet(p, n) >= 0) {
      memmove(p->data + n, p->data, p->size - n);
      memcpy(p->data, par->extradata, n);
    }
  }
  /* AAC in a transport stream without a decoder: only the first frame of each PES packet is timed. */
  if ((int)p->stream_index == c->ai && c->sound_rate > 0) {
    if (p->pts == AV_NOPTS_VALUE && p->dts == AV_NOPTS_VALUE) p->pts = p->dts = c->sound_next;
    if (p->duration <= 0) p->duration = av_rescale_q(1024, (AVRational){1, c->sound_rate}, st->time_base);
    int64_t at = p->pts != AV_NOPTS_VALUE ? p->pts : p->dts;
    c->sound_next = at == AV_NOPTS_VALUE ? at : at + p->duration;
  }
  js_packet(p->stream_index, ts(p->pts), ts(p->dts), (double)p->duration, av_q2d(st->time_base), c->start,
            !!(p->flags & AV_PKT_FLAG_KEY), p->data, p->size);
  for (int i = 0; i < p->side_data_elems; i++)
    js_side(p->side_data[i].type, p->side_data[i].data, (int)p->side_data[i].size);
  av_packet_unref(p);
  return 1;
}

EMSCRIPTEN_KEEPALIVE int nv_seek(Ctx *c, double seconds) {
  for (int k = 0; k < 2; k++)
    if (c->dec[k]) avcodec_flush_buffers(c->dec[k]);
  swr_free(&c->swr);
  c->vnext = c->anext = seconds;
  c->errors = 0;
  c->sound_next = AV_NOPTS_VALUE;
  int s = c->vi >= 0 ? c->vi : c->ai;
  AVStream *st = c->fmt->streams[s];
  double tb = av_q2d(st->time_base);
  /* Program and transport streams have no index: a seek can land after a key frame. Step back until one is at or before. */
  int found = 0, scanned = 0;
  for (int attempt = 0; attempt < 7; attempt++) {
    double want = seconds - (attempt ? 1 << (attempt - 1) : 0);
    int64_t t = (int64_t)llround((FFMAX(want, 0) + c->start) / tb);
    av_packet_unref(c->held);
    if (av_seek_frame(c->fmt, s, t, AVSEEK_FLAG_BACKWARD) < 0 && av_seek_frame(c->fmt, s, t, AVSEEK_FLAG_ANY) < 0 &&
        av_seek_frame(c->fmt, -1, 0, AVSEEK_FLAG_BYTE) < 0)
      return 0;
    if (c->vi < 0) return 1;
    found = 0;
    for (int n = 0; n < 2000 && !found && read_packet(c); n++) {
      found = c->pkt->stream_index == c->vi && c->pkt->flags & AV_PKT_FLAG_KEY;
      if (!found) av_packet_unref(c->pkt);
    }
    if (!found) continue;
    av_packet_move_ref(c->held, c->pkt);
    int64_t at = c->held->pts != AV_NOPTS_VALUE ? c->held->pts : c->held->dts;
    double got = at == AV_NOPTS_VALUE ? seconds : at * tb - c->start;
    /* Far short of the target: a file without a full index (AVI) only seeks into what was already read. Read on to the
     * target, which indexes its key frames, then seek once more. */
    if (seconds - got > 10 && !scanned++) {
      av_packet_unref(c->held);
      int past = 0;
      while (!past && read_packet(c)) {
        int64_t p = c->pkt->pts != AV_NOPTS_VALUE ? c->pkt->pts : c->pkt->dts;
        past = c->pkt->stream_index == c->vi && c->pkt->flags & AV_PKT_FLAG_KEY && p != AV_NOPTS_VALUE &&
               p * tb - c->start > seconds;
        av_packet_unref(c->pkt);
      }
      attempt = -1;
      continue;
    }
    if (want <= 0 || got <= seconds + 0.001) break;
  }
  /* No key frame anywhere near (a tiny or cut stream): start from the beginning. */
  if (!found) av_seek_frame(c->fmt, -1, 0, AVSEEK_FLAG_BYTE);
  return 1;
}

/* ---- decode ---- */

static AVCodecContext *decoder(Ctx *c, int k) {
  int i = k ? c->ai : c->vi;
  if (c->dec[k] || i < 0) return c->dec[k];
  AVStream *st = c->fmt->streams[i];
  const AVCodec *codec = avcodec_find_decoder(st->codecpar->codec_id);
  if (!codec) return NULL; /* left to the user's device (api.js: StreamInfo.decodable) */
  AVCodecContext *d = avcodec_alloc_context3(codec);
  if (!d || avcodec_parameters_to_context(d, st->codecpar) < 0) goto fail;
  d->pkt_timebase = st->time_base;
  d->thread_count = 1;
  d->max_pixels = MAX_PIXELS;
  if (avcodec_open2(d, codec, NULL) < 0) goto fail;
  return c->dec[k] = d;
fail:
  avcodec_free_context(&d);
  return NULL;
}

/* Planar little-endian YUV of any depth and subsampling to 8 bit I420 of the same size. */
static void to_i420(const AVFrame *f, const AVPixFmtDescriptor *d, uint8_t *out, int w, int h, const uint8_t *lut) {
  int shift = d->comp[0].depth - 8, cw = (w + 1) / 2, ch = (h + 1) / 2;
  for (int y = 0; y < h; y++, out += w) {
    const uint8_t *s = f->data[0] + (ptrdiff_t)y * f->linesize[0];
    const uint16_t *s16 = (const uint16_t *)s;
    if (!shift) memcpy(out, s, w);
    else if (lut) for (int x = 0; x < w; x++) out[x] = lut[s16[x] & 1023];
    else for (int x = 0; x < w; x++) out[x] = s16[x] >> shift;
  }
  /* chroma: halve what is not already halved; drop further samples (4:1:0, 4:1:1 are replicated) */
  int lw = d->log2_chroma_w, lh = d->log2_chroma_h;
  for (int p = 1; p < 3; p++)
    for (int y = 0; y < ch; y++, out += cw) {
      const uint8_t *s = f->data[p] + (ptrdiff_t)FFMIN((y * 2) >> lh, AV_CEIL_RSHIFT(h, lh) - 1) * f->linesize[p];
      const uint16_t *s16 = (const uint16_t *)s;
      if (lw == 1 && !shift) memcpy(out, s, cw);
      else if (lw == 1) for (int x = 0; x < cw; x++) out[x] = s16[x] >> shift;
      else if (!shift) for (int x = 0; x < cw; x++) out[x] = s[(x * 2) >> lw];
      else for (int x = 0; x < cw; x++) out[x] = s16[(x * 2) >> lw] >> shift;
    }
}

/* SMPTE 2084 luma (limited range) to a gamma 2.2 SDR picture, 203 nits as paper white. */
static void pq_lut(uint8_t *lut) {
  for (int i = 0; i < 1024; i++) {
    double e = FFMIN(FFMAX((i - 64) / 876.0, 0), 1), p = pow(e, 32 / 2523.0);
    double nits = 10000 * pow(FFMAX(p - 3424 / 4096.0, 0) / (2413 / 128.0 - 2392 / 128.0 * p), 8192 / 1305.0);
    double l = nits / 203, peak = 1000 / 203.0;
    l = FFMIN(l * (1 + l / (peak * peak)) / (1 + l), 1); /* extended Reinhard */
    lut[i] = (uint8_t)lround(16 + 219 * pow(l, 1 / 2.2));
  }
}

/* Deinterlace: each line becomes the mean of itself and the one below, which belongs to the other field. */
static void blend(uint8_t *p, int w, int h) {
  for (int y = 0; y + 1 < h; y++, p += w)
    for (int x = 0; x < w; x++) p[x] = (p[x] + p[x + w] + 1) >> 1;
}

/* One plane to half its size in both directions: the mean of 2x2 samples, which also blends the two fields. */
static void half_plane(const uint8_t *src, int stride, int shift, const uint8_t *lut, uint8_t *out, int w, int h) {
  for (int y = 0; y < h; y++, src += 2 * (ptrdiff_t)stride, out += w) {
    if (!shift) {
      const uint8_t *a = src, *b = src + stride;
      for (int x = 0; x < w; x++) out[x] = (a[2 * x] + a[2 * x + 1] + b[2 * x] + b[2 * x + 1] + 2) >> 2;
      continue;
    }
    const uint16_t *a = (const uint16_t *)src, *b = (const uint16_t *)(src + stride);
    if (lut) for (int x = 0; x < w; x++) out[x] = lut[((a[2 * x] + a[2 * x + 1] + b[2 * x] + b[2 * x + 1] + 2) >> 2) & 1023];
    else for (int x = 0; x < w; x++) out[x] = (a[2 * x] + a[2 * x + 1] + b[2 * x] + b[2 * x + 1] + 2) >> (2 + shift);
  }
}

static int plain_yuv(const AVPixFmtDescriptor *d) {
  return !(d->flags & (AV_PIX_FMT_FLAG_RGB | AV_PIX_FMT_FLAG_BE | AV_PIX_FMT_FLAG_PAL | AV_PIX_FMT_FLAG_FLOAT)) &&
         d->flags & AV_PIX_FMT_FLAG_PLANAR && d->nb_components >= 3 && d->comp[1].plane == 1 && d->comp[2].plane == 2 &&
         d->comp[0].depth >= 8 && d->comp[0].depth <= 16 && !d->comp[0].shift && d->log2_chroma_h <= 2;
}

static enum AVPixelFormat unjpeg(enum AVPixelFormat f) {
  return f == AV_PIX_FMT_YUVJ420P ? AV_PIX_FMT_YUV420P : f == AV_PIX_FMT_YUVJ422P ? AV_PIX_FMT_YUV422P :
         f == AV_PIX_FMT_YUVJ444P ? AV_PIX_FMT_YUV444P : f == AV_PIX_FMT_YUVJ440P ? AV_PIX_FMT_YUV440P :
         f == AV_PIX_FMT_YUVJ411P ? AV_PIX_FMT_YUV411P : f;
}

/* Scales src into tight I420 at out. */
static int scale(Ctx *c, const uint8_t *const src[], const int stride[], int w, int h, enum AVPixelFormat fmt, uint8_t *out,
                 int dw, int dh) {
  int cw = (dw + 1) / 2;
  uint8_t *dst[4] = {out, out + dw * dh, out + dw * dh + cw * ((dh + 1) / 2)};
  int dstride[4] = {dw, cw, cw};
  c->sws = sws_getCachedContext(c->sws, w, h, fmt, dw, dh, AV_PIX_FMT_YUV420P, SWS_BILINEAR, NULL, NULL, NULL);
  return c->sws && sws_scale(c->sws, src, stride, 0, h, dst, dstride) > 0;
}

static void picture(Ctx *c, int max_side) {
  AVFrame *f = c->frame;
  AVStream *st = c->fmt->streams[c->vi];
  enum AVPixelFormat fmt = unjpeg(f->format);
  const AVPixFmtDescriptor *d = av_pix_fmt_desc_get(fmt);
  int w = f->width, h = f->height;
  if (!d || w <= 0 || h <= 0 || (long long)w * h > MAX_PIXELS) return;
  int dw = w, dh = h, side = FFMAX(w, h);
  if (max_side > 0 && side > max_side) {
    dw = FFMAX((int)av_rescale(w, max_side, side) & ~1, 2);
    dh = FFMAX((int)av_rescale(h, max_side, side) & ~1, 2);
  }
  int scaled = dw != w || dh != h;
  int interlaced = !!(f->flags & AV_FRAME_FLAG_INTERLACED), plain = plain_yuv(d);
  int size = dw * dh + 2 * ((dw + 1) / 2) * ((dh + 1) / 2);
  av_fast_malloc(&c->pic, &c->pic_size, size + 64);
  if (!c->pic) return;

  const uint8_t *lut = NULL;
  if (f->color_trc == AVCOL_TRC_SMPTE2084 && d->comp[0].depth == 10) {
    if (!c->has_lut) { pq_lut(c->lut); c->has_lut = 1; }
    lut = c->lut;
  }
  if (plain && !scaled) {
    to_i420(f, d, c->pic, w, h, lut);
  } else if (plain && d->log2_chroma_w == 1 && d->log2_chroma_h == 1 && dw * 2 == w && dh * 2 == h && !(dw & 1) && !(dh & 1)) {
    /* 4:2:0 to exactly half (1080p shown at 960): much cheaper than converting and scaling */
    int shift = d->comp[0].depth - 8;
    half_plane(f->data[0], f->linesize[0], shift, lut, c->pic, dw, dh);
    for (int p = 1; p < 3; p++)
      half_plane(f->data[p], f->linesize[p], shift, NULL, c->pic + dw * dh + (p - 1) * (dw / 2) * (dh / 2), dw / 2, dh / 2);
    interlaced = 0;
  } else if (interlaced && dh * 2 <= h) { /* one field is enough, and free */
    int stride[4] = {f->linesize[0] * 2, f->linesize[1] * 2, f->linesize[2] * 2, f->linesize[3] * 2};
    if (!scale(c, (const uint8_t *const *)f->data, stride, w, h / 2, fmt, c->pic, dw, dh)) return;
    interlaced = 0;
  } else if (plain && (d->comp[0].depth != 8 || interlaced)) { /* convert (and tone map) first, then scale */
    int cw = (w + 1) / 2, ch = (h + 1) / 2;
    av_fast_malloc(&c->tmp, &c->tmp_size, w * h + 2 * cw * ch + 64);
    if (!c->tmp) return;
    to_i420(f, d, c->tmp, w, h, lut);
    if (interlaced) {
      blend(c->tmp, w, h);
      blend(c->tmp + w * h, cw, ch);
      blend(c->tmp + w * h + cw * ch, cw, ch);
      interlaced = 0;
    }
    const uint8_t *src[4] = {c->tmp, c->tmp + w * h, c->tmp + w * h + cw * ch};
    int stride[4] = {w, cw, cw};
    if (!scale(c, src, stride, w, h, AV_PIX_FMT_YUV420P, c->pic, dw, dh)) return;
  } else if (!scale(c, (const uint8_t *const *)f->data, f->linesize, w, h, fmt, c->pic, dw, dh)) {
    return;
  }
  if (interlaced) {
    int cw = (dw + 1) / 2, ch = (dh + 1) / 2;
    blend(c->pic, dw, dh);
    blend(c->pic + dw * dh, cw, ch);
    blend(c->pic + dw * dh + cw * ch, cw, ch);
  }

  int rgb = d->flags & (AV_PIX_FMT_FLAG_RGB | AV_PIX_FMT_FLAG_PAL);
  int matrix = rgb ? 0 : f->colorspace == AVCOL_SPC_BT709 ? 1
             : f->colorspace == AVCOL_SPC_BT2020_NCL || f->colorspace == AVCOL_SPC_BT2020_CL ? 2
             : f->colorspace == AVCOL_SPC_BT470BG || f->colorspace == AVCOL_SPC_SMPTE170M ? 0 : h >= 720;
  int full = !rgb && !lut && (f->color_range == AVCOL_RANGE_JPEG || fmt != f->format);
  double pts = f->best_effort_timestamp != AV_NOPTS_VALUE ? f->best_effort_timestamp * av_q2d(st->time_base) - c->start : c->vnext;
  AVRational fr = st->avg_frame_rate;
  c->vnext = pts + (fr.num > 0 && fr.den > 0 ? av_q2d(av_inv_q(fr)) : 1 / 25.0);
  js_picture(pts, dw, dh, c->pic, size, matrix, full);
}

static void sound(Ctx *c) {
  AVFrame *f = c->frame;
  int channels = f->ch_layout.nb_channels, out = channels > 1 ? 2 : 1;
  if (channels < 1 || channels > 64 || f->sample_rate <= 0 || f->nb_samples <= 0) return;
  if (!c->swr || c->swr_rate != f->sample_rate || c->swr_fmt != f->format || c->swr_channels != channels) {
    swr_free(&c->swr);
    AVChannelLayout in = {0}, to = {0};
    if (f->ch_layout.order == AV_CHANNEL_ORDER_UNSPEC) av_channel_layout_default(&in, channels);
    else if (av_channel_layout_copy(&in, &f->ch_layout) < 0) return;
    av_channel_layout_default(&to, out);
    int r = swr_alloc_set_opts2(&c->swr, &to, AV_SAMPLE_FMT_FLTP, f->sample_rate, &in, f->format, f->sample_rate, 0, NULL);
    av_channel_layout_uninit(&in);
    if (r < 0 || swr_init(c->swr) < 0) { swr_free(&c->swr); return; }
    c->swr_rate = f->sample_rate;
    c->swr_fmt = f->format;
    c->swr_channels = channels;
  }
  for (int i = 0; i < out; i++) {
    av_fast_malloc(&c->audio[i], &c->audio_size[i], (size_t)f->nb_samples * sizeof(float));
    if (!c->audio[i]) return;
  }
  uint8_t *dst[2] = {(uint8_t *)c->audio[0], (uint8_t *)c->audio[1]};
  int n = swr_convert(c->swr, dst, f->nb_samples, (const uint8_t **)f->extended_data, f->nb_samples);
  if (n <= 0) return;
  double pts = f->best_effort_timestamp != AV_NOPTS_VALUE
             ? f->best_effort_timestamp * av_q2d(c->fmt->streams[c->ai]->time_base) - c->start : c->anext;
  c->anext = pts + (double)n / f->sample_rate;
  js_sound(pts, f->sample_rate, out, c->audio[0], c->audio[out - 1], n);
}

/* k: 0 video, 1 audio. data == NULL drains the decoder. side: side_count records of (int type, int size, bytes).
 * Returns 0, or -1 when there is no decoder for this stream. Damaged packets are skipped. */
EMSCRIPTEN_KEEPALIVE int nv_decode(Ctx *c, int k, const uint8_t *data, int size, double pts, double dts, double duration,
                                   int key, const uint8_t *side, int side_count, int max_side) {
  AVCodecContext *d = decoder(c, k);
  if (!d) return -1;
  AVPacket *p = NULL;
  if (data) {
    p = c->pkt;
    if (size <= 0 || av_new_packet(p, size) < 0) return 0;
    memcpy(p->data, data, size);
    p->pts = isnan(pts) ? AV_NOPTS_VALUE : llround(pts);
    p->dts = isnan(dts) ? AV_NOPTS_VALUE : llround(dts);
    p->duration = llround(duration);
    p->flags = key ? AV_PKT_FLAG_KEY : 0;
    for (int i = 0; i < side_count; i++) {
      int type = AV_RL32(side), n = AV_RL32(side + 4);
      uint8_t *to = av_packet_new_side_data(p, type, n);
      if (to) memcpy(to, side + 8, n);
      side += 8 + n;
    }
  }
  int sent;
  do { /* drain between sends so a full decoder never drops the packet */
    sent = avcodec_send_packet(d, p);
    int got = 0;
    for (int n = 0; n < 4096 && avcodec_receive_frame(d, c->frame) >= 0; n++, got++) {
      if (k) sound(c);
      else picture(c, max_side);
      av_frame_unref(c->frame);
    }
    if (!got) break;
  } while (sent == AVERROR(EAGAIN));
  if (p) av_packet_unref(p);
  else avcodec_flush_buffers(d);
  return 0;
}
