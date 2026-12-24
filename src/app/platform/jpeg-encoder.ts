import type { DecodedImage } from "./decoded-image"
import { withIccProfile } from "./jpeg-icc"
import { drawOriented, swapsSides } from "./raw-embedded"

/**
 * Decoded pixels as an upright JPEG of at most `maxDim` px. The pixel values are not converted: the file's colour
 * profile goes into the JPEG instead. Transparent areas are white, since a JPEG has no alpha.
 * @param image A decoded image with its pixels.
 * @param maxDim Longest side of the output.
 * @returns The JPEG, or `null` without a 2D context.
 */
export const encodeJpeg = async (
  { pixels, orientation = 1, icc }: DecodedImage,
  maxDim: number
): Promise<Blob | null> => {
  if (!pixels) return null
  const scale = Math.min(1, maxDim / Math.max(pixels.width, pixels.height))
  const width = Math.max(1, Math.round(pixels.width * scale))
  const height = Math.max(1, Math.round(pixels.height * scale))
  const bitmap = await createImageBitmap(new ImageData(pixels.data, pixels.width, pixels.height), {
    resizeWidth: width,
    resizeHeight: height,
    resizeQuality: "medium"
  })
  try {
    const turned = swapsSides(orientation)
    const canvas = new OffscreenCanvas(turned ? height : width, turned ? width : height)
    const context = canvas.getContext("2d")
    if (!context) return null
    context.fillStyle = "white" // part of the picture, not of the UI: no design token
    context.fillRect(0, 0, canvas.width, canvas.height)
    drawOriented(context, bitmap, orientation, width, height)
    const jpeg = await canvas.convertToBlob({ type: "image/jpeg", quality: 0.85 })
    if (!icc) return jpeg
    return new Blob([withIccProfile(new Uint8Array(await jpeg.arrayBuffer()), icc)], { type: "image/jpeg" })
  } finally {
    bitmap.close()
  }
}
