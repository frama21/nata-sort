import { useId } from "react"
import { Icon, type IconName } from "../../lib/icons.tsx"

export interface Tile {
  label: string
  /** Isi tile: warna contoh (Storybook), teks sampel ("Aa"), ikon (Impor), atau kosong (None). */
  swatch?: string
  sample?: string
  icon?: IconName
  /** Tile "tanpa" (None): garis miring. */
  none?: boolean
}

export interface TileGridProps {
  /** Nama kelompok radio (`aria-label`), mis. "Adjustment presets". */
  label: string
  tiles: Tile[]
  /** Jumlah kolom: 3, 4, atau 5. `0` = satu baris bergulir menyamping. */
  columns?: 0 | 3 | 4 | 5
  /** Tile terpilih (label). */
  value?: string
  /** Rasio thumbnail. Bawaan 1 (kotak); transisi 16 / 10. */
  ratio?: number
}

/** Pilihan satu dari banyak berupa tile bergambar: preset, LUT, transisi, font, animasi, latar. Grup radio native. */
export function TileGrid({ label, tiles, columns = 5, value, ratio = 1 }: TileGridProps) {
  const name = useId()
  return (
    <fieldset className="cs-tiles" data-cols={columns} aria-label={label} style={{ ["--ratio" as string]: String(ratio) }}>
      {tiles.map((t) => (
        <label key={t.label} className="cs-tile">
          <input type="radio" name={name} defaultChecked={t.label === value} className="cs-tile-input" />
          <span className="cs-tile-img" data-none={t.none ? "true" : undefined} style={t.swatch ? { ["--sw" as string]: t.swatch } : undefined}>
            {t.icon && <Icon name={t.icon} size="lg" />}
            {t.sample && <span className="cs-tile-sample">{t.sample}</span>}
          </span>
          <span className="cs-tile-label">{t.label}</span>
        </label>
      ))}
    </fieldset>
  )
}
