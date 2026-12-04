import { Button } from "../Button/Button.tsx"

export interface CanvasToolbarProps {
  /** Persen zoom saat ini, tampil tabular di antara tombol. */
  zoom?: number
  /** Tampilkan tombol Sebelum/sesudah (layar edit). */
  compare?: boolean
  /** Tampilkan tombol pembuka panel kanan (lebar 720 sampai 1079 px). */
  panelToggle?: boolean
}

/** Bilah alat kanvas: satu pil melayang di kanan bawah kanvas berisi alat tampilan (zoom, pas layar, sebelum/sesudah, panel). */
export function CanvasToolbar({ zoom = 100, compare, panelToggle }: CanvasToolbarProps) {
  return (
    <div className="cs-canvasbar" role="toolbar" aria-label="Alat tampilan">
      {compare && <><Button variant="text" size="small" icon="compare" label="Sebelum dan sesudah" /><span className="cs-canvasbar-sep" aria-hidden="true" /></>}
      <Button variant="text" size="small" icon="minus" label="Perkecil" />
      <span className="cs-canvasbar-zoom cs-num">{zoom}%</span>
      <Button variant="text" size="small" icon="plus" label="Perbesar" />
      <Button variant="text" size="small" icon="fit" label="Pas layar" />
      {panelToggle && <><span className="cs-canvasbar-sep" aria-hidden="true" /><Button variant="text" size="small" icon="panel" label="Tampilkan detail" aria-expanded={false} /></>}
    </div>
  )
}
