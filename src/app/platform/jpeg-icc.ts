/** Profile bytes per APP2 segment: the segment length field is 16 bit and holds a 16-byte header too. */
const CHUNK = 65_519

/**
 * Put a colour profile into a JPEG, so the browser shows pixels that are not sRGB (Display P3) in their true colours.
 * Only an RGB profile fits an RGB JPEG; a grey or CMYK one is left out. A profile the encoder wrote itself is replaced.
 * @param jpeg A JPEG.
 * @param icc The profile of the pixels.
 * @returns The JPEG with the profile.
 */
export const withIccProfile = (jpeg: Uint8Array<ArrayBuffer>, icc: Uint8Array): Uint8Array<ArrayBuffer> => {
  if (String.fromCharCode(...icc.subarray(16, 20)) !== "RGB ") return jpeg
  const before: Uint8Array[] = [jpeg.subarray(0, 2)] // SOI, then JFIF's APP0, which has to stay first
  const after: Uint8Array[] = []
  let at = 2
  while (at + 4 <= jpeg.length && jpeg[at] === 0xff && jpeg[at + 1] !== 0xda) {
    const end = at + 2 + ((jpeg[at + 2] << 8) | jpeg[at + 3])
    const segment = jpeg.subarray(at, end)
    const isProfile =
      jpeg[at + 1] === 0xe2 && String.fromCharCode(...jpeg.subarray(at + 4, at + 15)) === "ICC_PROFILE"
    if (jpeg[at + 1] === 0xe0) before.push(segment)
    else if (!isProfile) after.push(segment)
    at = end
  }
  const count = Math.ceil(icc.length / CHUNK)
  for (let i = 0; i < count; i++) {
    const part = icc.subarray(i * CHUNK, (i + 1) * CHUNK)
    const length = part.length + 16
    before.push(
      new Uint8Array([
        0xff,
        0xe2,
        length >> 8,
        length & 0xff,
        ...new TextEncoder().encode("ICC_PROFILE\0"),
        i + 1,
        count
      ]),
      part
    )
  }
  const parts = [...before, ...after, jpeg.subarray(at)]
  const out = new Uint8Array(parts.reduce((sum, part) => sum + part.length, 0))
  let offset = 0
  for (const part of parts) {
    out.set(part, offset)
    offset += part.length
  }
  return out
}
