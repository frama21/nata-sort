export interface SkeletonProps {
  /** Lebar, angka dalam px atau nilai CSS. Bawaan 100%. */
  width?: number | string
  /** Tinggi, angka dalam px atau nilai CSS. Bawaan 12px (satu baris teks). */
  height?: number | string
  /** Sudut. Bawaan radius-sm dari CSS. */
  radius?: number | string
}

/** Bentuk sementara saat thumbnail atau panel dimuat. */
export function Skeleton({ width = "100%", height = 12, radius }: SkeletonProps) {
  return <span className="cs-skeleton" aria-hidden="true" style={{ display: "block", width, height, borderRadius: radius }} />
}
