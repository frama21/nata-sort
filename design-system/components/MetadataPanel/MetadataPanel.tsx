import { CatalogMarks } from "../CatalogMarks/CatalogMarks.tsx"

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
        <CatalogMarks rating={4} label="green" flag="pick" editable />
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
