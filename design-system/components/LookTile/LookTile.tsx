import { Icon } from "../../lib/icons.tsx"

export interface LookTileProps {
  /** Nama tampilan (preset, profil, LUT). */
  name: string
  /** Look yang sedang terpakai pada foto: cincin aksen 2 px, nama 500 `fg`. */
  applied?: boolean
  /** Thumbnail sedang dirender: skeleton. */
  loading?: boolean
  /** Tile "Impor" bergaris putus (LUT). */
  importer?: boolean
  /** Warna contoh thumbnail di Storybook. */
  swatch?: string
}

/** Satu tile galeri look di HP: thumbnail 84 px dan nama di bawahnya. Ketuk = terapkan. */
export function LookTile({ name, applied, loading, importer, swatch }: LookTileProps) {
  return (
    <button type="button" className="cs-look" aria-pressed={importer ? undefined : !!applied}>
      <span className="cs-look-img" data-kind={importer ? "import" : loading ? "loading" : undefined} style={swatch ? { ["--sw" as string]: swatch } : undefined}>
        {importer && <Icon name="plus" size="lg" />}
      </span>
      <span className="cs-look-name">{name}</span>
    </button>
  )
}

/** Strip galeri bergulir menyamping. */
export function LookStrip({ label, children }: { label: string; children: React.ReactNode }) {
  return <div className="cs-lookstrip" role="group" aria-label={label}>{children}</div>
}
