import { useEffect, useId, useLayoutEffect, useRef, useState, type KeyboardEvent } from "react"
import { isHexColor, type HexColor } from "../../lib/color.ts"
import { Icon } from "../../lib/icons.tsx"
import { cssVars } from "../../lib/utils.ts"
import { Button } from "../Button/Button.tsx"
import { ColorPicker } from "../ColorPicker/ColorPicker.tsx"

export interface SwatchPickerProps {
  /** Nama kelompok (`aria-label`): "Colour", "Channel". */
  label: string
  /** Warna; label aksesibel = nama bila ada, selain itu hex. */
  colors: { value: string; name?: string }[]
  /** Pilihan awal: nilai salah satu `colors`, "none", atau hex kanonik (warna custom terpilih). Berubah dari luar = diikuti. */
  value?: string
  /** Pilihan "Tanpa warna" bergaris miring di awal. */
  none?: boolean
  /** Sel terakhir: cincin pelangi yang membuka ColorPicker (warna custom, `#rrggbb`). */
  custom?: boolean
  /** Pipet di awal (pilih warna dari pratinjau). */
  eyedropper?: boolean
  /** Bergulir satu baris (latar KALA); bawaan membungkus. */
  scroll?: boolean
  /** Ringkas: lingkaran 22 px, jarak 8 px, selalu satu baris tersebar rata selebar kolom (baris Label katalog), tanpa membesar di layar sentuh. */
  compact?: boolean
  /** Grid dengan jumlah kolom tetap (palet folder: 4). Panah atas dan bawah melompat satu baris. */
  columns?: number
  /**
   * Tempat ColorPicker. `popover` (bawaan): kartu menempel di sel custom, untuk baris label.
   * `replace`: pemilih menggantikan grid di dalam popover milik pemilik (header Kembali + "Warna custom"), tanpa popover bersarang.
   */
  customView?: "popover" | "replace"
  /** Pemilih sudah terbuka saat dirender (story). */
  defaultOpen?: boolean
  /** Pilihan berubah: nilai preset, "none", atau hex custom. Warna custom hanya dilaporkan saat commit, tidak saat digeser. */
  onChange?: (value: string) => void
}

/** Warna awal pemilih bila belum ada warna custom terpilih. */
const START: HexColor = "#14b8a6"

interface PaneProps {
  start: HexColor
  /** Pratinjau langsung (sel custom ikut berwarna). */
  onLive: (hex: HexColor) => void
  /** Commit: simpan sebagai pilihan. */
  onSelect: (hex: HexColor) => void
  /** Escape: pemilik menutup; yang sudah disimpan tetap. */
  onCancel: () => void
}

/** ColorPicker dengan pembukuan commit. Saat ditutup pemilik (klik di luar, Kembali) warna yang belum di-commit ikut disimpan. */
function CustomPane({ start, onLive, onSelect, onCancel }: PaneProps) {
  const [live, setLive] = useState(start)
  const liveRef = useRef(start)
  const doneRef = useRef(start)
  const select = useRef(onSelect)
  useEffect(() => { select.current = onSelect })
  useEffect(() => () => { if (liveRef.current !== doneRef.current) select.current(liveRef.current) }, [])
  return (
    <ColorPicker
      label="Warna custom"
      value={live}
      onChange={(h) => { liveRef.current = h; setLive(h); onLive(h) }}
      onCommit={(h) => { liveRef.current = doneRef.current = h; setLive(h); onSelect(h) }}
      onCancel={() => { liveRef.current = doneRef.current; onCancel() }}
    />
  )
}

/** Pilihan warna: lingkaran 32 px (target 44 px) dalam grup radio. Juga titik band HSL, kanal kurva, palet folder, dan label katalog. */
export function SwatchPicker({ label, colors, value, none, custom, eyedropper, scroll, compact, columns, customView = "popover", defaultOpen, onChange }: SwatchPickerProps) {
  const name = useId()
  const [sel, setSel] = useState(value)
  const [seen, setSeen] = useState(value)
  const [open, setOpen] = useState(!!defaultOpen && !!custom)
  const [preview, setPreview] = useState<HexColor | null>(null)
  const [place, setPlace] = useState<{ end: boolean; top: boolean; x?: number; y?: number }>({ end: false, top: false })
  const selRef = useRef(sel)
  const atOpen = useRef(sel)
  const cell = useRef<HTMLButtonElement>(null)
  const anchor = useRef<HTMLSpanElement>(null)
  const pop = useRef<HTMLDivElement>(null)
  const pane = useRef<HTMLDivElement>(null)
  const refocus = useRef(false)
  const byUser = useRef(false)
  if (value !== seen) { setSeen(value); setSel(value) }
  useEffect(() => { selRef.current = sel })

  const select = (v: string) => { selRef.current = v; setSel(v); onChange?.(v) }
  const close = (focusCell = false) => { refocus.current = focusCell; setOpen(false); setPreview(null) }
  const cancel = () => close(true) // Escape menutup; yang sudah disimpan tetap, hanya pratinjau yang belum disimpan dibuang
  const openPicker = () => { atOpen.current = selRef.current; byUser.current = true; setPreview(null); setOpen(true) }

  const isCustom = typeof sel === "string" && isHexColor(sel) && !colors.some((c) => c.value === sel)
  const shown = preview ?? (isCustom ? (sel as HexColor) : null)

  // Fokus: masuk ke area saat terbuka, kembali ke sel saat ditutup lewat Escape atau Kembali.
  useEffect(() => {
    if (open) { if (byUser.current) (pop.current ?? pane.current)?.querySelector<HTMLElement>(".cs-cp-area")?.focus() }
    else if (refocus.current) { refocus.current = false; cell.current?.focus() }
  }, [open])

  // Klik di luar menutup (warna yang belum di-commit disimpan oleh CustomPane saat dilepas). Mode `replace` ditutup oleh popover pemilik.
  useEffect(() => {
    if (!open || customView !== "popover") return
    const away = (e: PointerEvent) => { if (anchor.current && !anchor.current.contains(e.target as Node)) close() }
    document.addEventListener("pointerdown", away)
    return () => document.removeEventListener("pointerdown", away)
  }, [open, customView])

  // Letak popover: rata kanan bila tidak muat ke kanan, di atas sel bila tidak muat ke bawah.
  // Baris yang bergulir (`scroll`) memotong anak absolut, jadi popovernya `fixed` dengan koordinat dari sel.
  useLayoutEffect(() => {
    if (!open || customView !== "popover" || !pop.current) return
    const r = pop.current.getBoundingClientRect()
    const a = anchor.current!.getBoundingClientRect()
    const above = r.bottom > window.innerHeight - 8 && a.top > r.height + 14
    if (scroll) {
      const x = Math.max(8, Math.min(a.left, window.innerWidth - r.width - 8))
      const y = above ? a.top - r.height - 6 : a.bottom + 6
      setPlace((p) => (p.x === x && p.y === y ? p : { end: false, top: false, x, y }))
      return
    }
    const end = r.right > window.innerWidth - 8
    setPlace((p) => (p.end === end && p.top === above ? p : { end, top: above }))
  }, [open, customView, scroll])

  // Grid: panah memindah fokus (dan memilih, seperti radio) per 1 kolom atau 1 baris.
  const onKeyDown = (e: KeyboardEvent<HTMLFieldSetElement>) => {
    if (!columns) return
    const step = e.key === "ArrowLeft" ? -1 : e.key === "ArrowRight" ? 1 : e.key === "ArrowUp" ? -columns : e.key === "ArrowDown" ? columns : 0
    if (!step) return
    const items = [...e.currentTarget.querySelectorAll<HTMLElement>("input[type=radio], .cs-sw-custom")]
    const next = items[items.indexOf(e.target as HTMLElement) + step]
    e.preventDefault()
    if (!next) return
    next.focus()
    if (next instanceof HTMLInputElement) next.click()
  }

  if (open && customView === "replace") {
    return (
      <div ref={pane} className="cs-sw-pane" role="group" aria-label={label}>
        <div className="cs-sw-pane-head">
          <Button icon="prev" label="Kembali ke palet" variant="text" size="small" onClick={() => close(true)} />
          <span className="cs-sw-pane-title">Warna custom</span>
        </div>
        <CustomPane start={isCustom ? (sel as HexColor) : START} onLive={setPreview} onSelect={select} onCancel={cancel} />
      </div>
    )
  }

  const customButton = (
    <button
      ref={cell}
      type="button"
      className="cs-sw cs-sw-custom"
      aria-label={shown ? `Warna custom ${shown}` : "Warna custom"}
      aria-haspopup="dialog"
      aria-expanded={open}
      data-selected={shown ? "true" : undefined}
      onClick={() => (open ? close() : openPicker())}
    >
      <span className="cs-sw-dot cs-sw-rainbow" data-filled={shown ? "" : undefined} style={shown ? cssVars({ "--sw-fill": shown }) : undefined}><Icon name="plus" /></span>
    </button>
  )

  return (
    <fieldset className="cs-swatches" data-scroll={scroll ? "true" : undefined} data-compact={compact ? "" : undefined} data-grid={columns ? "" : undefined} style={columns ? cssVars({ "--cols": columns }) : undefined} aria-label={label} onKeyDown={onKeyDown}>
      {eyedropper && <button type="button" className="cs-sw cs-sw-tool" aria-label="Eyedropper"><Icon name="pipette" /></button>}
      {none && <label className="cs-sw"><input type="radio" name={name} checked={sel === "none"} onChange={() => select("none")} aria-label="Tanpa warna" /><span className="cs-sw-dot cs-sw-none" /></label>}
      {colors.map((c) => (
        <label key={c.value} className="cs-sw">
          <input type="radio" name={name} checked={sel === c.value} onChange={() => select(c.value)} aria-label={c.name ?? c.value} />
          <span className="cs-sw-dot" style={{ background: c.value }} />
        </label>
      ))}
      {custom && (customView === "popover" ? (
        <span ref={anchor} className="cs-anchor">
          {customButton}
          {open && (
            <div ref={pop} className="cs-sw-pop" role="dialog" aria-label="Warna custom" data-align={place.end ? "end" : undefined} data-side={place.top ? "top" : undefined} style={place.x === undefined ? undefined : { left: place.x, top: place.y }}>
              <CustomPane start={isCustom ? (sel as HexColor) : START} onLive={setPreview} onSelect={select} onCancel={cancel} />
            </div>
          )}
        </span>
      ) : customButton)}
    </fieldset>
  )
}
