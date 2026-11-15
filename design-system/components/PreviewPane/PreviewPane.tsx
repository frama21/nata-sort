export interface PreviewPaneProps {
  /** Teks saat belum ada yang di-hover ("Arahkan ke preset untuk pratinjau"). */
  idle: string
  /** Sedang merender pratinjau. */
  rendering?: boolean
  /** Nama item yang sedang dipratinjau; tampil sebagai keterangan di bawah gambar. */
  caption?: string
  /** Warna contoh gambar di Storybook (app memakai hasil render). */
  swatch?: string
}

/** Kotak pratinjau 3:2 di atas daftar preset, profil, history, dan snapshot. */
export function PreviewPane({ idle, rendering, caption, swatch }: PreviewPaneProps) {
  const has = !!caption && !rendering
  return (
    <div className="cs-preview">
      <div className="cs-preview-frame" style={has && swatch ? { ["--sw" as string]: swatch } : undefined} data-has={has ? "true" : undefined} aria-live="polite">
        {!has && <span className="cs-preview-idle">{rendering ? "Merender pratinjau…" : idle}</span>}
      </div>
      {has && <p className="cs-preview-caption">{caption}</p>}
    </div>
  )
}
