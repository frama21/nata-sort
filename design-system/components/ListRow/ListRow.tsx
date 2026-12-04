import { Button } from "../Button/Button.tsx"
import type { IconName } from "../../lib/icons.tsx"
import { cx } from "../../lib/utils.ts"

export interface RowAction { icon: IconName; label: string; danger?: boolean }

export interface ListRowProps {
  /** Teks utama satu baris (nama preset, langkah history, nama snapshot). */
  label: string
  /** Keterangan kecil tabular: waktu di kanan, atau tanggal di baris kedua bila `twoLine`. */
  meta?: string
  /** Meta di baris kedua di bawah label (snapshot). */
  twoLine?: boolean
  /** Baris yang sedang dipakai atau dipilih (`aria-current`): latar `surface-3`. */
  selected?: boolean
  /** Baris bawaan yang tidak aktif (mis. "Import" di history): teks `fg-muted`. */
  muted?: boolean
  /** Aksi ikon di kanan (hapus, pulihkan). Tampil saat hover atau fokus; selalu tampil di layar sentuh. */
  actions?: RowAction[]
}

/** Satu baris daftar di panel samping: tekan = pakai, hover/fokus = pratinjau. */
export function ListRow({ label, meta, twoLine, selected, muted, actions }: ListRowProps) {
  return (
    <li className={cx("cs-row", twoLine && "cs-row-two", muted && "cs-row-muted")} data-selected={selected ? "true" : undefined}>
      <button type="button" className="cs-row-main" aria-current={selected ? "true" : undefined}>
        <span className="cs-row-label">{label}</span>
        {meta && <span className="cs-row-meta">{meta}</span>}
      </button>
      {actions && actions.length > 0 && (
        <span className="cs-row-actions">
          {actions.map((a) => <Button key={a.label} variant="text" size="small" color={a.danger ? "danger" : "neutral"} icon={a.icon} label={a.label} />)}
        </span>
      )}
    </li>
  )
}

export interface ListGroupProps {
  /** Judul kelompok (folder preset, "Bawaan", "Preset saya"). */
  title?: string
  children: React.ReactNode
}

/** Kelompok baris dengan judul kecil di atasnya. */
export function ListGroup({ title, children }: ListGroupProps) {
  return (
    <div className="cs-rowgroup" role="group" aria-label={title}>
      {title && <p className="cs-rowgroup-title">{title}</p>}
      <ul className="cs-rowlist">{children}</ul>
    </div>
  )
}
