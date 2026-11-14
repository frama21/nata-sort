import { useEffect, useState, type ReactNode } from "react"
import { cx } from "../../lib/utils.ts"
import { Button } from "../Button/Button.tsx"

export interface DialogProps {
  /** Judul berupa pertanyaan atau aksi ("Ganti nama folder"); juga `aria-label`. */
  title: string
  /** Teks tombol pembuka. Tanpa pemicu, dialog tampil statis tanpa bisa ditutup (untuk dokumentasi). */
  trigger?: string
  /** Terbuka saat pertama dirender (hanya dengan `trigger`). */
  defaultOpen?: boolean
  /** Sheet bawah (HP): pegangan di atas, geser dari bawah dengan `ease-sheet`. */
  sheet?: boolean
  /** Tombol di kanan bawah: batal (`text`) lalu aksi utama (`flat` + `accent`). Klik tombol menutup dialog. */
  actions?: ReactNode
  /** Isi dialog. */
  children?: ReactNode
}

/** Dialog di tengah atau sheet bawah: scrim fade + panel scale 0.96 ke 1 (sheet: geser dari bawah), 280ms. Escape dan klik scrim menutup. */
export function Dialog({ title, trigger, defaultOpen, sheet, actions, children }: DialogProps) {
  const [open, setOpen] = useState(trigger ? !!defaultOpen : true)
  useEffect(() => {
    if (!open || !trigger) return
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false) }
    document.addEventListener("keydown", esc)
    return () => document.removeEventListener("keydown", esc)
  }, [open, trigger])
  const close = () => setOpen(false)
  const panel = (
    <section role="dialog" aria-modal="true" aria-label={title} className={cx("cs-dialog", sheet && "cs-sheet")} onClick={(e) => e.stopPropagation()}>
      {sheet && <span className="cs-sheet-handle" aria-hidden="true" />}
      <h2 className="cs-dialog-title">{title}</h2>
      {children}
      {actions && <div className="cs-dialog-actions" onClick={trigger ? close : undefined}>{actions}</div>}
    </section>
  )
  if (!trigger) return <div className="cs-scrim cs-scrim-static" data-open="true">{panel}</div>
  return (
    <div className="cs-stagebox">
      <div style={{ padding: 16 }}><Button onClick={() => setOpen(true)}>{trigger}</Button></div>
      <div className={cx("cs-scrim", sheet && "cs-scrim-sheet")} data-open={String(open)} onClick={close}>{panel}</div>
    </div>
  )
}
