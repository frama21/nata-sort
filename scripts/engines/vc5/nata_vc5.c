/*
 * NATA VC-5 decoder: calls gopro/gpr's DecodeImage directly (vc5_decoder_process does not report the dimensions).
 * Nothing is freed here: the JS side (api.js) restores linear memory after every call.
 */
#include <emscripten/emscripten.h>
#include "headers.h"

/* Checked by the patched UpdateCodecState (build.sh) before anything is allocated for the image. */
uint64_t nata_max_pixels;
uint32_t nata_width, nata_height;

static int32_t out[4]; /* status, width, height, data */

EMSCRIPTEN_KEEPALIVE int32_t *vc5_decode(uint8_t *data, size_t len, int gbrg, int bits, int max_pixels) {
  DECODER_PARAMETERS parameters;
  STREAM input;
  IMAGE image;
  RGB_IMAGE rgb;

  nata_max_pixels = (uint64_t)max_pixels;
  nata_width = nata_height = 0;
  InitDecoderParameters(&parameters);
  parameters.enabled_parts = VC5_ENABLED_PARTS;
  parameters.rgb_resolution = GPR_RGB_RESOLUTION_NONE;
  parameters.allocator.Alloc = malloc;
  parameters.allocator.Free = free;
  parameters.output.format = gbrg ? (bits == 12 ? PIXEL_FORMAT_RAW_GBRG_12 : PIXEL_FORMAT_RAW_GBRG_14)
                                  : (bits == 12 ? PIXEL_FORMAT_RAW_RGGB_12 : PIXEL_FORMAT_RAW_RGGB_14);
  InitImage(&image);
  InitRGBImage(&rgb);
  out[0] = OpenStreamBuffer(&input, data, len);
  if (!out[0]) out[0] = DecodeImage(&input, &image, &rgb, &parameters);
  if (!out[0] && (!image.buffer || !image.width || !image.height)) out[0] = CODEC_ERROR_IMAGE_DIMENSIONS;
  out[1] = out[0] ? nata_width : image.width;
  out[2] = out[0] ? nata_height : image.height;
  out[3] = (int32_t)(uintptr_t)image.buffer;
  return out;
}
