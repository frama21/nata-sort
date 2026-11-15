import type { ReactNode } from "react"
import { Icon, type IconName } from "../../lib/icons.tsx"

export interface PanelSectionProps {
  /** Judul bagian, sentence case ("Folder sortir", "Info foto"). */
  title: string
  /** Ikon 16 px di kiri judul. */
  icon?: IconName
  /** Keterangan satu baris di bawah judul (mis. nama file aktif). */
  subtitle?: string
  /** Isi kanan judul: hitungan (Badge), persen tabular, atau satu Button `text` `small` ikon. */
  trailing?: ReactNode
  children?: ReactNode
}

/** Satu bagian di panel samping: judul dengan ikon dan isi, dipisah garis dari bagian berikutnya. Panel datar: bukan kartu di dalam panel. */
export function PanelSection({ title, icon, subtitle, trailing, children }: PanelSectionProps) {
  return (
    <section className="cs-psec" aria-label={title}>
      <header className="cs-psec-head">
        {icon && <Icon name={icon} className="cs-psec-icon" />}
        <span className="cs-psec-titles">
          <span className="cs-psec-title">{title}</span>
          {subtitle && <span className="cs-psec-sub">{subtitle}</span>}
        </span>
        {trailing && <span className="cs-psec-trail">{trailing}</span>}
      </header>
      {children && <div className="cs-psec-body">{children}</div>}
    </section>
  )
}
