// The box structure of ISO base media files (ISO/IEC 14496-12), as far as a HEIF picture needs it. Files are hostile:
// every read goes through a DataView, which throws past its end, and every count is bounded before it is looped over.

/** More entries than any picture has; a header that claims more is damaged. */
export const MAX_ENTRIES = 10_000

/** One box: its four-letter type and the content after the header. */
export interface Box {
  type: string
  body: Uint8Array
}

/** Reads big-endian numbers from left to right. */
export class Cursor {
  at = 0
  readonly bytes: Uint8Array
  private readonly view: DataView

  constructor(bytes: Uint8Array) {
    this.bytes = bytes
    this.view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  }

  /** An unsigned number of 0, 1, 2, 4 or 8 bytes. */
  /**
   * An unsigned number.
   * @param size Its width: 0, 1, 2, 4 or 8 bytes.
   * @returns The number.
   */
  uint(size: number): number {
    const from = this.at
    this.at += size
    if (size === 0) return 0
    if (size === 1) return this.view.getUint8(from)
    if (size === 2) return this.view.getUint16(from)
    if (size === 4) return this.view.getUint32(from)
    if (size === 8) return Number(this.view.getBigUint64(from))
    throw new RangeError("bad field size")
  }

  /** A signed 32-bit number. */
  /**
   * A signed 32-bit number.
   * @returns The number.
   */
  int(): number {
    return this.uint(4) | 0
  }

  /**
   * Bytes as characters.
   * @param length How many.
   * @returns The text.
   */
  text(length = 4): string {
    return String.fromCharCode(...this.take(length))
  }

  /**
   * The next bytes.
   * @param length How many.
   * @returns A view of them.
   */
  take(length: number): Uint8Array {
    if (length < 0 || this.at + length > this.bytes.length) throw new RangeError("box past its end")
    return this.bytes.subarray(this.at, (this.at += length))
  }

  /** The version and flags that start a "full box". */
  /**
   * The version and flags that start a "full box".
   * @returns Them.
   */
  full(): { version: number; flags: number } {
    const version = this.uint(1)
    return { version, flags: (this.uint(1) << 16) | this.uint(2) }
  }

  /**
   * What has not been read.
   * @returns A view of it.
   */
  rest(): Uint8Array {
    return this.bytes.subarray(this.at)
  }
}

/**
 * The header of the box that starts where the cursor is.
 * @param cursor At least 8 bytes of it must be there, 16 for a box with a large size.
 * @returns Its type, the header's length and the box's whole length (0: to the end of what holds it).
 */
export const boxHeader = (cursor: Cursor): { type: string; header: number; size: number } => {
  const start = cursor.at
  let size = cursor.uint(4)
  const type = cursor.text()
  if (size === 1) size = cursor.uint(8)
  const header = cursor.at - start
  if (size !== 0 && size < header) throw new RangeError("bad box size")
  return { type, header, size }
}

/**
 * The boxes that fill `bytes`, one after the other.
 * @param bytes The content of a box that holds boxes.
 * @returns Them.
 */
export const boxes = (bytes: Uint8Array): Box[] => {
  const cursor = new Cursor(bytes)
  const found: Box[] = []
  while (cursor.at + 8 <= bytes.length && found.length < MAX_ENTRIES) {
    const { type, header, size } = boxHeader(cursor)
    found.push({ type, body: cursor.take(size ? size - header : bytes.length - cursor.at) })
  }
  return found
}
