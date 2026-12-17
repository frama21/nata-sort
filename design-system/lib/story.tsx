// Bantuan khusus Storybook. Bukan bagian dari komponen; app tidak perlu menyalin ini.
import { createContext, useContext, useEffect, useRef, useState } from "react"
import type { App } from "./apps.ts"
import { isHexColor } from "./color.ts"
import { Button } from "../components/Button/Button.tsx"
import { SwatchPicker } from "../components/SwatchPicker/SwatchPicker.tsx"

/** App yang sedang dirender oleh decorator (kolom NATA, RONA, atau KALA). */
export const SuiteAppContext = createContext<App>("rona")

/** Pakai di `render` story untuk komponen yang punya prop `app`. */
export function useSuiteApp(): App {
  return useContext(SuiteAppContext)
}

/** README komponen sebagai deskripsi halaman Docs, tanpa judul H1 (judul sudah dari Storybook). */
export function docs(readme: string) {
  return { docs: { description: { component: readme.replace(/^#\s+.*\n+/, "") } } }
}

/** Tujuh warna folder sortir NATA (`folder-1` sampai `folder-7`); `folder-8` hanya milik project lama dan tidak ditawarkan. */
export const FOLDER_COLORS = ["Pink", "Pasir", "Zaitun", "Tosca", "Biru", "Indigo", "Ungu"].map((name, i) => ({ value: `var(--folder-${i + 1})`, name }))

/** Lima label katalog dengan nama Indonesia. */
export const LABEL_SWATCHES = [["red", "Merah"], ["yellow", "Kuning"], ["green", "Hijau"], ["blue", "Biru"], ["purple", "Ungu"]]
  .map(([c, name]) => ({ value: `var(--label-${c})`, name }))

/**
 * Popover "Ganti warna" palet folder, menempel di tombol ⋮: tujuh warna dan sel custom dalam grid 4 x 2.
 * Sel custom mengganti isi popover dengan ColorPicker (tombol Kembali); satu popover, tanpa yang bersarang.
 * Preset menutup popover; warna custom tetap terbuka sampai Kembali, Escape, atau klik di luar.
 */
export function FolderColorPopover({ defaultValue = "var(--folder-4)", defaultOpen }: { defaultValue?: string; defaultOpen?: boolean }) {
  const [open, setOpen] = useState(!!defaultOpen)
  const [value, setValue] = useState(defaultValue)
  const box = useRef<HTMLSpanElement>(null)
  const fresh = useRef(!!defaultOpen)
  useEffect(() => {
    if (!open) { fresh.current = false; return }
    const away = (e: PointerEvent) => { if (box.current && !box.current.contains(e.target as Node)) setOpen(false) }
    // Escape yang sudah ditangani ColorPicker (kembali ke palet) tidak menutup popover; Escape berikutnya menutup.
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape" && !e.defaultPrevented) setOpen(false) }
    document.addEventListener("pointerdown", away)
    document.addEventListener("keydown", esc)
    return () => { document.removeEventListener("pointerdown", away); document.removeEventListener("keydown", esc) }
  }, [open])
  return (
    <span ref={box} className="cs-anchor">
      <Button icon="more" label="Ganti warna" variant="text" size="small" aria-haspopup="dialog" aria-expanded={open} onClick={() => setOpen(!open)} />
      {open && (
        <div className="cs-sw-pop cs-layer" role="dialog" aria-label="Ganti warna folder" data-align="end" style={{ padding: "var(--space-2)" }}>
          <SwatchPicker
            label="Warna folder"
            colors={FOLDER_COLORS}
            value={value}
            columns={4}
            custom
            customView="replace"
            defaultOpen={fresh.current}
            onChange={(v) => { setValue(v); if (!isHexColor(v)) setOpen(false) }}
          />
        </div>
      )}
    </span>
  )
}
