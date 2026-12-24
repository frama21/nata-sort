import { LABEL_COLORS } from "../../lib/apps.ts"
import { CatalogMarks } from "../CatalogMarks/CatalogMarks.tsx"
import { SegmentedControl } from "../SegmentedControl/SegmentedControl.tsx"
import { SwatchPicker } from "../SwatchPicker/SwatchPicker.tsx"

export interface MetadataGroup {
  /** Judul kelompok, sentence case. */
  title: string
  /** Pasangan [kunci, nilai]. Nilai kosong ditulis "Tidak ada". */
  rows: Array<[string, string]>
}

export interface MetadataPanelProps {
  /** Kelompok di bawah Katalog. Bawaan: File dan Kamera untuk satu foto RAW. */
  groups?: MetadataGroup[]
}

const LABEL_NAMES = { red: "Merah", yellow: "Kuning", green: "Hijau", blue: "Biru", purple: "Ungu" }

const DEFAULT_GROUPS: MetadataGroup[] = [
  { title: "File", rows: [["Nama", "IMG_0412.CR3"], ["Ukuran", "24,1 MB"], ["Folder", "Ceremony"]] },
  { title: "Kamera", rows: [["Kamera", "Canon EOS R6"], ["Lensa", "RF 50mm F1.8"], ["Eksposur", "1/250 s, f/2.0, ISO 400"], ["Diambil", "14 Nov 2026, 10.42"]] }
]

/** Panel info file: katalog di atas, lalu kelompok File dan Kamera. */
export function MetadataPanel({ groups = DEFAULT_GROUPS }: MetadataPanelProps) {
  return (
    <section className="cs-meta" aria-label="Info file">
      <div className="cs-meta-group">
        <span className="cs-meta-title">Katalog</span>
        <div className="cs-meta-field"><span className="cs-meta-key">Rating</span><CatalogMarks rating={4} editable /></div>
        <div className="cs-meta-field">
          <span className="cs-meta-key">Label</span>
          <SwatchPicker label="Label warna" none custom compact value="var(--label-green)" colors={LABEL_COLORS.map((c) => ({ value: `var(--label-${c})`, name: LABEL_NAMES[c] }))} />
        </div>
        <div className="cs-meta-field">
          <span className="cs-meta-key">Penanda</span>
          <SegmentedControl label="Penanda" defaultValue="pick" options={[{ value: "pick", label: "Dipilih", icon: "flag-check" }, { value: "none", label: "Tanpa flag", icon: "flag" }, { value: "reject", label: "Ditolak", icon: "flag-x" }]} />
        </div>
      </div>
      {groups.map((g) => (
        <div key={g.title} className="cs-meta-group">
          <span className="cs-meta-title">{g.title}</span>
          {g.rows.map(([k, v]) => (
            <div key={k} className="cs-meta-row"><span className="cs-meta-key">{k}</span><span className="cs-meta-val">{v}</span></div>
          ))}
        </div>
      ))}
    </section>
  )
}
