/**
 * Whether no other picture is built on this H.264 packet (every slice has `nal_ref_idc` 0), so that a player which is
 * behind may leave it out.
 * @param data The packet.
 * @param annexB Start codes between the units; else each is led by its 4-byte length.
 * @returns True when it can be skipped.
 */
export const isDisposable = (data: Uint8Array, annexB: boolean): boolean => {
  let slices = 0
  // ponytail: 4-byte lengths only (what MP4 and Matroska write); another size finds no slice and nothing is skipped.
  for (let i = 0; i + 4 < data.length;) {
    let at: number
    if (annexB) {
      if (data[i] || data[i + 1] || data[i + 2] !== 1) {
        i++
        continue
      }
      at = i + 3
      i += 4
    } else {
      at = i + 4
      i = at + data[i] * 0x1000000 + ((data[i + 1] << 16) | (data[i + 2] << 8) | data[i + 3])
    }
    const type = data[at] & 31
    if (type < 1 || type > 5) continue
    if (data[at] & 0x60) return false
    slices++
  }
  return slices > 0
}
