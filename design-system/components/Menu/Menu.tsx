import { useEffect, useRef, useState } from "react"
import { Icon, type IconName } from "../../lib/icons.tsx"
import { cx } from "../../lib/utils.ts"
import { Button, type ButtonProps } from "../Button/Button.tsx"
import { Kbd } from "../Kbd/Kbd.tsx"
import { Badge } from "../Badge/Badge.tsx"

export interface MenuAction {
  /** Nama aksi, kata kerja di depan. */
  label: string
  /** Ikon di kolom kiri (diganti centang bila `checked`). */
  icon?: IconName
  /** Item centang (`menuitemcheckbox`); `undefined` berarti item biasa. */
  checked?: boolean
  /** Item yang sedang disorot (hover atau panah). */
  active?: boolean
  /** Aksi yang menghapus: warna danger, taruh paling bawah. */
  danger?: boolean
  /** Pintasan di kanan. */
  kbd?: string
  /** Lencana kecil di kanan label (mis. "AI"). */
  badge?: string
  /** Aksi yang sedang tidak bisa dipakai (mis. saat AI bekerja). */
  disabled?: boolean
}

export type MenuItem = MenuAction | { separator: true } | { heading: string }

export interface MenuProps {
  /** Isi menu; `{ separator: true }` untuk garis pemisah. */
  items: MenuItem[]
  /** Nama menu untuk pembaca layar (`aria-label`). */
  label?: string
  /** Teks tombol pemicu. Tanpa pemicu, daftar menu tampil statis (mis. isi ContextMenu). */
  trigger?: string
  /** Ikon di kiri teks pemicu. */
  icon?: IconName
  /** Terbuka saat pertama dirender. */
  defaultOpen?: boolean
  /** Gaya tombol pemicu (mis. `{ variant: "outlined", size: "small", block: true }`). */
  triggerProps?: Pick<ButtonProps, "variant" | "size" | "block" | "disabled">
  /** Dipanggil saat item dipilih; menu dengan pemicu lalu menutup. */
  onPick?: (item: MenuAction) => void
}

function MenuList({ label, items, onPick }: { label?: string; items: MenuItem[]; onPick?: (item: MenuAction) => void }) {
  return (
    <div className="cs-layer cs-menu" role="menu" aria-label={label}>
      {items.map((it, i) => "separator" in it
        ? <div key={i} className="cs-menu-sep" role="separator" />
        : "heading" in it
        ? <div key={i} className="cs-menu-heading" role="presentation">{it.heading}</div>
        : (
          <button
            key={i}
            type="button"
            role={it.checked != null ? "menuitemcheckbox" : "menuitem"}
            aria-checked={it.checked != null ? it.checked : undefined}
            data-active={it.active ? "true" : undefined}
            disabled={it.disabled}
            className={cx("cs-menu-item", it.danger && "cs-menu-danger")}
            onClick={() => onPick?.(it)}
          >
            <span className="cs-menu-check">{it.checked ? <Icon name="check" /> : it.icon ? <Icon name={it.icon} /> : null}</span>
            {it.label}
            {it.badge && <Badge>{it.badge}</Badge>}
            {it.kbd && <Kbd>{it.kbd}</Kbd>}
          </button>
        ))}
    </div>
  )
}

/** Daftar aksi dari tombol: terbuka dengan scale 0.95 ke 1 dari sudut kiri atas, klik di luar atau Escape menutup. */
export function Menu({ items, label, trigger, icon, defaultOpen, onPick, triggerProps }: MenuProps) {
  const [open, setOpen] = useState(!!defaultOpen)
  const ref = useRef<HTMLSpanElement>(null)
  useEffect(() => {
    if (!open) return
    const away = (e: PointerEvent) => { if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false) }
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false) }
    document.addEventListener("pointerdown", away)
    document.addEventListener("keydown", esc)
    return () => { document.removeEventListener("pointerdown", away); document.removeEventListener("keydown", esc) }
  }, [open])
  if (!trigger) return <MenuList label={label} items={items} onPick={onPick} />
  return (
    <span ref={ref} className="cs-anchor">
      <Button {...triggerProps} prependIcon={icon} aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen(!open)}>{trigger}</Button>
      <div className="cs-pop" data-open={String(open)}>
        <MenuList label={label} items={items} onPick={(it) => { setOpen(false); onPick?.(it) }} />
      </div>
    </span>
  )
}
