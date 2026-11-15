import { useId, useState, type ReactNode } from "react"
import { Icon } from "../../lib/icons.tsx"

export interface AccordionSectionProps {
  /** Judul bagian ("Cahaya", "Warna", "Rasio"). */
  title: string
  /** Ringkasan nilai di kanan judul saat tertutup (mis. "9:16"). */
  summary?: string
  /** Aksi kecil di kanan judul (Button text small ikon, mis. Atur ulang). */
  actions?: ReactNode
  /** Terbuka saat pertama tampil. */
  defaultOpen?: boolean
  children?: ReactNode
}

/** Bagian yang bisa dilipat di dalam panel (panel edit RONA, Inspector KALA). */
export function AccordionSection({ title, summary, actions, defaultOpen, children }: AccordionSectionProps) {
  const [open, setOpen] = useState(!!defaultOpen)
  const id = useId()
  return (
    <section className="cs-acc" data-open={String(open)}>
      <div className="cs-acc-head">
        <button type="button" className="cs-acc-trigger" aria-expanded={open} aria-controls={id} onClick={() => setOpen(!open)}>
          <Icon name="chevron" className="cs-acc-chevron" />
          <span className="cs-acc-title">{title}</span>
          {!open && summary && <span className="cs-acc-summary">{summary}</span>}
        </button>
        {actions && <span className="cs-acc-actions">{actions}</span>}
      </div>
      <div id={id} className="cs-acc-body" hidden={!open}>{children}</div>
    </section>
  )
}
