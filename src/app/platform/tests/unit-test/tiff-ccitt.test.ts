import { describe, expect, it } from "bun:test"
import { decodeFax, type FaxParameters } from "../../tiff-ccitt"

/** Code words as written in T.4, spaces ignored, packed from the highest bit. */
const pack = (code: string): Uint8Array => {
  const bits = code.replaceAll(" ", "")
  return Uint8Array.from({ length: Math.ceil(bits.length / 8) }, (_, i) =>
    parseInt(bits.slice(i * 8, i * 8 + 8).padEnd(8, "0"), 2)
  )
}
const decode = (code: string, p: Partial<FaxParameters> = {}) =>
  Array.from(decodeFax(pack(code), { compression: 4, tileWidth: 8, tileHeight: 1, ...p }))

const EOL = "000000000001"
const W2 = "0111"
const B3 = "10"
const W3 = "1000"

describe("decodeFax", () => {
  it("reads modified Huffman, each row on a new byte", () => {
    // White 8; then white 0 and black 8.
    expect(decode("10011 000  00110101 000101", { compression: 2, tileHeight: 2 })).toEqual([0, 0xff])
  })

  it("adds make-up codes to the run, the long ones too", () => {
    const row = decode("11011 1110", { compression: 2, tileWidth: 70 })
    expect(row).toEqual(new Array(9).fill(0))
    const long = decode("00000001000 00110101", { compression: 2, tileWidth: 1792 })
    expect(long).toHaveLength(224)
  })

  it("reads group 3 rows, one- and two-dimensional", () => {
    const flat = `${W2}${B3}${W3}`
    expect(decode(`${EOL}${flat}${EOL}${flat}`, { compression: 3, tileHeight: 2 })).toEqual([0x38, 0x38])
    expect(decode(`${EOL}1${flat}${EOL}0 111`, { compression: 3, tileHeight: 2, twoDimensional: true })).toEqual([
      0x38, 0x38
    ])
    // Without the end-of-line marks some writers leave out.
    expect(decode(flat, { compression: 3 })).toEqual([0x38])
  })

  it("reads group 4: horizontal, vertical and pass", () => {
    const rows = [
      `001 ${W2} ${B3} 1`, // runs, then the right edge
      "011 010 1", // one right of the change above, one left of the next
      "0001 1", // pass under the black run
      "1"
    ]
    expect(decode(rows.join(""), { tileHeight: 4 })).toEqual([0x38, 0x10, 0, 0])
  })

  it("reads the lowest bit first when the file says so", () => {
    expect(
      Array.from(
        decodeFax(Uint8Array.of(0b0001_1001), { compression: 2, tileWidth: 8, tileHeight: 1, reversed: true })
      )
    ).toEqual([0])
  })

  it("keeps what came before a damaged tail, and refuses a damaged start", () => {
    expect(decode(`001 ${W2} ${B3} 1`, { tileHeight: 3 })).toEqual([0x38, 0, 0])
    // A vertical step back to before the position reached.
    expect(decode(`001 ${W2} ${B3} 1  001 ${W3} ${B3} 0000010`, { tileHeight: 2 })).toEqual([0x38, 0])
    expect(() => decode("0000000000000000")).toThrow()
    expect(() => decode("1", { tileWidth: 100_000, tileHeight: 100_000 })).toThrow()
  })
})
