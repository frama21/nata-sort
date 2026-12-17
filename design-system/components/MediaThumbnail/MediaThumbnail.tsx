import { useState } from "react"
import type { App, LabelColor } from "../../lib/apps.ts"
import { Icon, STAR } from "../../lib/icons.tsx"
import { cssVars } from "../../lib/utils.ts"
import { SelectionMark } from "../SelectionMark/SelectionMark.tsx"

/** Palet pemandangan contoh: langit, bukit, latar depan. */
const SCENES = [
  ["#8fa3ad", "#4f5d4a", "#2f3a2c"], ["#c9b49a", "#8a6f55", "#4a3b2e"], ["#9aa7b8", "#5d6b80", "#2c3442"],
  ["#b8b1a3", "#6f7a62", "#39402f"], ["#a99da8", "#6b5e70", "#3a3140"], ["#c2c8c0", "#7e8a80", "#434c45"]
] as const

/** Gambar contoh pengganti foto asli. */
function SampleArt({ tone = 0 }: { tone?: number }) {
  const c = SCENES[tone % SCENES.length]
  return (
    <svg className="cs-thumb-art" viewBox="0 0 150 100" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <rect width={150} height={100} fill={c[0]} />
      <path d="M0 62 C30 50 55 58 80 52 S130 44 150 50 V100 H0Z" fill={c[1]} />
      <path d="M0 80 C40 70 70 84 110 74 S140 72 150 76 V100 H0Z" fill={c[2]} />
    </svg>
  )
}

export interface MediaThumbnailProps {
  /** Nama file di bawah gambar; dipotong dengan elipsis bila panjang. */
  name: string
  /** App pemilik: bentuk SelectionMark dan warna garis pilihan. */
  app?: App
  /** Indeks palet gambar contoh (0 sampai 5, berulang). */
  tone?: number
  /** Status pilihan awal. Klik mengubahnya secara instan. */
  selected?: boolean
  /** Rating 1 sampai 5; 0 atau kosong tidak ditampilkan. */
  rating?: number
  /** Label warna katalog. */
  label?: LabelColor
  /** Flag katalog: dipilih atau ditolak. */
  flag?: "pick" | "reject"
  /** Durasi video (mis. `0:42`); tanpa ini dianggap foto. */
  duration?: string
  /** NATA: folder tujuan sortir (nama dan nomor warna `folder-1` sampai `folder-8`), chip pertama berlatar warna folder. */
  folder?: { name: string; color: number }
  /** File asli tidak ditemukan lagi di folder (dipindah atau dihapus di luar app): gambar diredupkan, chip peringatan di kiri atas. */
  missing?: boolean
}

/** Thumbnail foto atau video dengan tanda katalog dan penanda pilihan. */
export function MediaThumbnail({ name, app = "rona", tone, selected, rating, label, flag, duration, folder, missing }: MediaThumbnailProps) {
  const [sel, setSel] = useState(!!selected)
  return (
    <button type="button" className="cs-thumb" data-missing={missing || undefined} aria-selected={sel} aria-label={name + (missing ? ", file asli tidak ditemukan" : "") + (sel ? ", terpilih" : "")} onClick={() => setSel(!sel)}>
      <span className="cs-thumb-img">
        <SampleArt tone={tone} />
        {missing && <span className="cs-thumb-chip cs-thumb-missing" title="File asli tidak ditemukan"><Icon name="alert" /></span>}
        {sel && <SelectionMark app={app} />}
        {(rating || label || flag || duration || folder) && (
          <span className="cs-thumb-marks">
            {folder && <span className="cs-thumb-chip" data-folder="" title={folder.name} style={cssVars({ "--folder": `var(--folder-${folder.color})` })}><span className="cs-thumb-folder-name">{folder.name}</span></span>}
            {rating ? <span className="cs-thumb-chip"><span className="cs-star" data-on="true"><svg viewBox="0 0 24 24" aria-hidden="true"><path d={STAR} /></svg></span>{rating}</span> : null}
            {label && <span className="cs-thumb-chip"><span className="cs-label-dot" style={cssVars({ "--dot": `var(--label-${label})` })} /></span>}
            {flag === "pick" && <span className="cs-thumb-chip"><Icon name="flag-check" /></span>}
            {flag === "reject" && <span className="cs-thumb-chip"><Icon name="flag-x" /></span>}
            {duration && <span className="cs-thumb-chip cs-thumb-dur"><Icon name="film" />{duration}</span>}
          </span>
        )}
      </span>
      <span className="cs-thumb-name">{name}</span>
    </button>
  )
}
