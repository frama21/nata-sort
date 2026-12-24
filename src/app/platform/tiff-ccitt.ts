// The fax compressions of TIFF (ITU-T T.4 and T.6), which geotiff does not have: 2 (modified Huffman), 3 and 4.
// geotiff takes it as a decoder of its own registry; the answer is the page's 1-bit rows, packed, black = 1.
import { addDecoder, type BaseDecoder } from "geotiff"

import { badSize } from "./decoded-image"

/** The code words of runs 0 to 63, then of 64, 128, ... 1728. */
const WHITE =
  "00110101 000111 0111 1000 1011 1100 1110 1111 10011 10100 00111 01000 001000 000011 110100 110101 101010 101011 0100111 0001100 0001000 0010111 0000011 0000100 0101000 0101011 0010011 0100100 0011000 00000010 00000011 00011010 00011011 00010010 00010011 00010100 00010101 00010110 00010111 00101000 00101001 00101010 00101011 00101100 00101101 00000100 00000101 00001010 00001011 01010010 01010011 01010100 01010101 00100100 00100101 01011000 01011001 01011010 01011011 01001010 01001011 00110010 00110011 00110100 11011 10010 010111 0110111 00110110 00110111 01100100 01100101 01101000 01100111 011001100 011001101 011010010 011010011 011010100 011010101 011010110 011010111 011011000 011011001 011011010 011011011 010011000 010011001 010011010 011000 010011011"
const BLACK =
  "0000110111 010 11 10 011 0011 0010 00011 000101 000100 0000100 0000101 0000111 00000100 00000111 000011000 0000010111 0000011000 0000001000 00001100111 00001101000 00001101100 00000110111 00000101000 00000010111 00000011000 000011001010 000011001011 000011001100 000011001101 000001101000 000001101001 000001101010 000001101011 000011010010 000011010011 000011010100 000011010101 000011010110 000011010111 000001101100 000001101101 000011011010 000011011011 000001010100 000001010101 000001010110 000001010111 000001100100 000001100101 000001010010 000001010011 000000100100 000000110111 000000111000 000000100111 000000101000 000001011000 000001011001 000000101011 000000101100 000001011010 000001100110 000001100111 0000001111 000011001000 000011001001 000001011011 000000110011 000000110100 000000110101 0000001101100 0000001101101 0000001001010 0000001001011 0000001001100 0000001001101 0000001110010 0000001110011 0000001110100 0000001110101 0000001110110 0000001110111 0000001010010 0000001010011 0000001010100 0000001010101 0000001011010 0000001011011 0000001100100 0000001100101"
/** Runs 1792, 1856, ... 2560, the same for both colours. */
const LONG =
  "00000001000 00000001100 00000001101 000000010010 000000010011 000000010100 000000010101 000000010110 000000010111 000000011100 000000011101 000000011110 000000011111"

/** Two-dimensional modes: 0 to 6 are the vertical offsets -3 to 3. */
const PASS = 7
const HORIZONTAL = 8
const MODES = "0000010 000010 010 1 011 000011 0000011 0001 001"

/**
 * A lookup from a code word (with a 1 in front, so leading zeros count) to its meaning.
 * @param codes The code words, separated by spaces.
 * @param value The meaning of the word at an index.
 * @returns The entries of the lookup.
 */
const table = (codes: string, value: (index: number) => number): [number, number][] =>
  codes.split(" ").map((code, i) => [parseInt(`1${code}`, 2), value(i)])

const runs = (codes: string): Map<number, number> =>
  new Map([...table(codes, i => (i < 64 ? i : (i - 63) * 64)), ...table(LONG, i => 1792 + i * 64)])

const RUNS = [runs(WHITE), runs(BLACK)]
const MODE = new Map(table(MODES, i => i))

/** What the tags say about the coded data. */
export interface FaxParameters {
  compression: number
  /** Pixels per row and rows of one strip or tile. */
  tileWidth: number
  tileHeight: number
  /** T4Options bit 0: group 3 rows may be two-dimensional. */
  twoDimensional?: boolean
  /** FillOrder 2: the first bit of a byte is the lowest one. */
  reversed?: boolean
}

/**
 * Decode one strip or tile. A damaged tail stays white, as other readers leave it.
 * @param data The coded bytes.
 * @param p What the tags say.
 * @returns Packed rows, each starting on a byte, black = 1.
 * @throws {Error} When not even the first row can be read, or the size is absurd.
 */
export const decodeFax = (data: Uint8Array, p: FaxParameters): Uint8Array<ArrayBuffer> => {
  const { tileWidth: width, tileHeight: height, compression } = p
  if (badSize(width, height)) throw new Error("bad fax size")
  const stride = Math.ceil(width / 8)
  const out = new Uint8Array(stride * height)
  const end = data.length * 8
  let at = 0
  const bit = (): number => {
    const value = (data[at >> 3] >> (p.reversed ? at & 7 : 7 - (at & 7))) & 1
    at++
    return value
  }
  const read = (codes: Map<number, number>): number => {
    let code = 1
    while (at < end && code < 1 << 13) {
      code = code * 2 + bit()
      const value = codes.get(code)
      if (value !== undefined) return value
    }
    throw new Error("bad fax code")
  }
  const run = (color: number): number => {
    let total = 0
    let part: number
    do {
      part = read(RUNS[color])
      total += part
    } while (part >= 64 && total <= width)
    return total
  }
  /** Passes an end-of-line mark: eleven or more zeros and a one. No code word starts with that many zeros. */
  const endOfLine = (): void => {
    const from = at
    let zeros = 0
    while (at < end && !bit()) zeros++
    if (zeros < 11) at = from
  }

  // The positions where the colour changes, on the row above and on this one.
  let above: number[] = []
  for (let y = 0; y < height; y++) {
    const row: number[] = []
    try {
      let flat = compression !== 4
      if (compression === 3) {
        endOfLine()
        if (p.twoDimensional) flat = bit() === 1
      }
      if (compression === 2) at = (at + 7) & ~7
      let a0 = flat ? 0 : -1
      let color = 0
      let i = 0
      while (a0 < width) {
        if (flat) {
          a0 += run(color)
          row.push(a0)
          color ^= 1
          continue
        }
        const mode = read(MODE)
        // b1: the first change above, right of a0, to the other colour; b2 the one after it.
        while (i > 0 && above[i - 1] > a0) i--
        while (i < above.length && above[i] <= a0) i++
        if ((i & 1) !== color && i < above.length) i++
        const b1 = above[i] ?? width
        if (mode === PASS) a0 = above[i + 1] ?? width
        else if (mode === HORIZONTAL) {
          const a1 = Math.max(a0, 0) + run(color)
          a0 = a1 + run(color ^ 1)
          row.push(a1, a0)
        } else {
          const a1 = b1 + mode - 3
          if (a1 < a0) throw new Error("bad fax row")
          a0 = a1
          row.push(a0)
          color ^= 1
        }
      }
    } catch (error) {
      if (y === 0) throw error
      break
    }
    for (let i = 0; i < row.length; i += 2) {
      const to = Math.min(row[i + 1] ?? width, width)
      for (let x = row[i]; x < to; x++) out[y * stride + (x >> 3)] |= 128 >> (x & 7)
    }
    above = row
  }
  return out
}

addDecoder(
  [2, 3, 4],
  async () =>
    class {
      parameters: FaxParameters
      constructor(parameters: FaxParameters) {
        this.parameters = parameters
      }
      async decode(data: ArrayBufferLike) {
        return decodeFax(new Uint8Array(data), this.parameters).buffer
      }
    } as unknown as typeof BaseDecoder,
  async directory => {
    const value = async (name: "TileWidth" | "TileLength" | "RowsPerStrip" | "T4Options" | "FillOrder") =>
      directory.hasTag(name) ? Number(await directory.loadValue(name)) : undefined
    const length = Number(await directory.loadValue("ImageLength"))
    return {
      compression: Number(await directory.loadValue("Compression")),
      tileWidth: (await value("TileWidth")) ?? Number(await directory.loadValue("ImageWidth")),
      // RowsPerStrip is often "all of it", written as 2^32 - 1.
      tileHeight: (await value("TileLength")) ?? Math.min((await value("RowsPerStrip")) ?? length, length),
      twoDimensional: !!(((await value("T4Options")) ?? 0) & 1),
      reversed: (await value("FillOrder")) === 2,
      // What geotiff's own decoders are given; a fax page is one plane of single bits without a predictor.
      predictor: 1,
      bitsPerSample: [1],
      planarConfiguration: 1
    }
  },
  false
)
