// Where the pixels of a picture end up once its transforms are applied.
import type { HeifTransform } from "./heif-reader"

/** A picture's upright size, and the affine map (as `canvas.setTransform` takes it) from its coded pixels to it. */
export interface Placement {
  width: number
  height: number
  matrix: [a: number, b: number, c: number, d: number, e: number, f: number]
}

/**
 * Apply the transforms, in the file's order.
 * @param width Coded width.
 * @param height Coded height.
 * @param transforms Rotations (quarter turns counterclockwise), mirrorings and crops.
 * @returns The placement; a crop reaching outside the picture is cut to it.
 */
export const place = (width: number, height: number, transforms: HeifTransform[]): Placement => {
  let [w, h] = [width, height]
  let [a, b, c, d, e, f] = [1, 0, 0, 1, 0, 0]
  // One more step after what is there: x' = p x + q y + s, y' = r x + t y + u.
  const then = (p: number, q: number, r: number, t: number, s: number, u: number) => {
    ;[a, b, c, d, e, f] = [
      p * a + q * b,
      r * a + t * b,
      p * c + q * d,
      r * c + t * d,
      p * e + q * f + s,
      r * e + t * f + u
    ]
  }
  for (const step of transforms) {
    if (step.kind === "mirror") {
      if (step.horizontal) then(-1, 0, 0, 1, w, 0)
      else then(1, 0, 0, -1, 0, h)
    } else if (step.kind === "rotate") {
      for (let i = 0; i < step.quarters; i++) {
        then(0, 1, -1, 0, 0, w)
        ;[w, h] = [h, w]
      }
    } else {
      // The crop is given around the picture's centre.
      const left = Math.max(0, Math.round(step.x + (w - step.width) / 2))
      const top = Math.max(0, Math.round(step.y + (h - step.height) / 2))
      then(1, 0, 0, 1, -left, -top)
      ;[w, h] = [Math.min(step.width, w - left), Math.min(step.height, h - top)]
    }
  }
  return { width: w, height: h, matrix: [a, b, c, d, e, f] }
}
