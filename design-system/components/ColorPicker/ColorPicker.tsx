import { useEffect, useId, useRef, useState, type KeyboardEvent, type PointerEvent } from "react"
import { hexToHsv, hsvToHex, isHexColor, parseHex, type HexColor, type Hsv } from "../../lib/color.ts"
import { Icon } from "../../lib/icons.tsx"
import { cssVars } from "../../lib/utils.ts"
import { Button } from "../Button/Button.tsx"

export interface ColorPickerProps {
  /** Nama pemilih untuk pembaca layar (`aria-label` grup), mis. "Warna label". */
  label: string
  /** Warna sekarang, `#rrggbb` kanonik. Nilai pertama yang terbaca jadi "warna awal" (setengah kiri chip pratinjau). */
  value: HexColor
  /** Langsung selama digeser atau diketik (pratinjau). Jangan simpan dari sini. */
  onChange?: (hex: HexColor) => void
  /** Sekali per tindakan: lepas pointer, Enter, hasil pipet, tombol awal, atau blur setelah keyboard. Simpan dari sini. */
  onCommit: (hex: HexColor) => void
  /** Escape. Pemilik mengembalikan warna awal dan menutup. */
  onCancel?: () => void
}

type EyeDropperCtor = new () => { open(): Promise<{ sRGBHex: string }> }

const FALLBACK: HexColor = "#000000"
const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n))
const round2 = (n: number) => Math.round(n * 100) / 100
const pct = (n: number) => Math.round(n * 100)

/** Hex jadi HSV; abu-abu dan hitam tidak punya hue, jadi hue lama dipertahankan agar slider tidak melompat ke 0. */
function fromHex(hex: HexColor, hue: number): Hsv {
  const n = hexToHsv(hex)
  return n.s === 0 || n.v === 0 ? { ...n, h: hue } : n
}

/** Seret di dalam kotak dengan pointer capture; posisi 0..1 di dua sumbu. `onEnd` sekali saat lepas. */
function dragProps(onMove: (x: number, y: number) => void, onEnd: () => void) {
  const at = (e: PointerEvent<HTMLDivElement>) => {
    const r = e.currentTarget.getBoundingClientRect()
    onMove(clamp((e.clientX - r.left) / r.width, 0, 1), clamp((e.clientY - r.top) / r.height, 0, 1))
  }
  return {
    onPointerDown: (e: PointerEvent<HTMLDivElement>) => { if (e.button !== 0) return; e.currentTarget.setPointerCapture(e.pointerId); at(e) },
    onPointerMove: (e: PointerEvent<HTMLDivElement>) => { if (e.currentTarget.hasPointerCapture(e.pointerId)) at(e) },
    onPointerUp: (e: PointerEvent<HTMLDivElement>) => { if (e.currentTarget.hasPointerCapture(e.pointerId)) { at(e); e.currentTarget.releasePointerCapture(e.pointerId) } },
    // Satu jalur untuk lepas, batal, dan kehilangan capture: commit tepat sekali.
    onLostPointerCapture: onEnd
  }
}

/**
 * Pemilih warna custom: area saturasi dan kecerahan, slider hue, chip pratinjau, isian hex, pipet.
 * Dikendalikan pemilik; tanpa popover di dalamnya (pemilik yang menempatkan kartu ini).
 */
export function ColorPicker({ label, value, onChange, onCommit, onCancel }: ColorPickerProps) {
  const initial = isHexColor(value) ? value : FALLBACK
  const [start] = useState(initial)
  const [hsv, setHsv] = useState(() => hexToHsv(initial))
  const [seen, setSeen] = useState(initial)
  // Teks yang sedang diketik; null = tampilkan hex sekarang.
  const [text, setText] = useState<string | null>(null)
  const [tried, setTried] = useState(false)
  const [canPipette] = useState(() => typeof window !== "undefined" && "EyeDropper" in window)
  const cur = useRef(hsv)
  const dirty = useRef(false)
  const errId = useId()
  const hex = hsvToHex(hsv)

  // Pemilik mengganti `value` dari luar: ikuti.
  if (initial !== seen) {
    setSeen(initial)
    if (initial !== hex) setHsv(fromHex(initial, hsv.h))
  }
  useEffect(() => { cur.current = hsv })

  const apply = (next: Hsv) => {
    const was = hsvToHex(cur.current)
    cur.current = next
    setHsv(next)
    const now = hsvToHex(next)
    if (now !== was) onChange?.(now)
  }
  const change = (next: Hsv) => { setText(null); apply(next) }
  const commit = (h: HexColor = hsvToHex(cur.current)) => { dirty.current = false; onCommit(h) }
  const key = (next: Hsv) => { dirty.current = true; change(next) }

  const area = dragProps((x, y) => change({ ...cur.current, s: x, v: 1 - y }), () => commit())
  const rail = dragProps((x) => change({ ...cur.current, h: x * 360 }), () => commit())

  const onAreaKey = (e: KeyboardEvent<HTMLDivElement>) => {
    const { s, v } = cur.current
    const d = e.shiftKey ? 0.1 : 0.01
    const set = (ns: number, nv: number) => key({ ...cur.current, s: clamp(round2(ns), 0, 1), v: clamp(round2(nv), 0, 1) })
    if (e.key === "ArrowLeft") set(s - d, v)
    else if (e.key === "ArrowRight") set(s + d, v)
    else if (e.key === "ArrowUp") set(s, v + d)
    else if (e.key === "ArrowDown") set(s, v - d)
    else if (e.key === "PageUp") set(s, v + 0.1)
    else if (e.key === "PageDown") set(s, v - 0.1)
    else if (e.key === "Home") set(0, v)
    else if (e.key === "End") set(1, v)
    else if (e.key === "Enter") commit()
    else return
    e.preventDefault()
  }
  const onHueKey = (e: KeyboardEvent<HTMLDivElement>) => {
    const h = cur.current.h
    const d = e.shiftKey ? 10 : 1
    const set = (nh: number) => key({ ...cur.current, h: clamp(Math.round(nh), 0, 360) })
    if (e.key === "ArrowRight" || e.key === "ArrowUp") set(h + d)
    else if (e.key === "ArrowLeft" || e.key === "ArrowDown") set(h - d)
    else if (e.key === "PageUp") set(h + 10)
    else if (e.key === "PageDown") set(h - 10)
    else if (e.key === "Home") set(0)
    else if (e.key === "End") set(360)
    else if (e.key === "Enter") commit()
    else return
    e.preventDefault()
  }

  const typed = (t: string) => {
    setText(t)
    setTried(false)
    const p = parseHex(t)
    if (p) apply(fromHex(p, cur.current.h))
  }
  const digits = (text ?? "").trim().replace(/^#/, "")
  // Hex yang belum selesai diketik ("#ab") bukan kesalahan; salah bila ada karakter bukan hex, terlalu panjang, atau Enter ditekan.
  const invalid = text !== null && !parseHex(text) && (tried || !/^[0-9a-f]*$/i.test(digits) || digits.length > 6)

  const pipette = async () => {
    try {
      const r = await new (window as unknown as { EyeDropper: EyeDropperCtor }).EyeDropper().open()
      const p = parseHex(r.sRGBHex)
      if (p) { change(fromHex(p, cur.current.h)); commit(p) }
    } catch { /* dibatalkan user */ }
  }
  const back = () => { change(fromHex(start, cur.current.h)); commit(start) }

  return (
    <div
      className="cs-cp"
      role="group"
      aria-label={label}
      style={cssVars({ "--cp-h": hsv.h })}
      onKeyDown={(e) => { if (e.key === "Escape" && onCancel) { e.preventDefault(); onCancel() } }}
    >
      <div
        className="cs-cp-area"
        role="slider"
        tabIndex={0}
        aria-label="Saturasi dan kecerahan"
        aria-roledescription="2D slider"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={pct(hsv.s)}
        aria-valuetext={`Saturasi ${pct(hsv.s)}%, kecerahan ${pct(hsv.v)}%`}
        onKeyDown={onAreaKey}
        onBlur={() => { if (dirty.current) commit() }}
        {...area}
      >
        <span className="cs-cp-thumb" style={{ left: `${hsv.s * 100}%`, top: `${(1 - hsv.v) * 100}%`, background: hex }} />
      </div>
      <div
        className="cs-cp-hue"
        role="slider"
        tabIndex={0}
        aria-label="Hue"
        aria-valuemin={0}
        aria-valuemax={360}
        aria-valuenow={Math.round(hsv.h)}
        aria-valuetext={`${Math.round(hsv.h)}°`}
        aria-orientation="horizontal"
        onKeyDown={onHueKey}
        onBlur={() => { if (dirty.current) commit() }}
        {...rail}
      >
        <span className="cs-cp-thumb" style={{ left: `${(hsv.h / 360) * 100}%`, background: hsvToHex({ h: hsv.h, s: 1, v: 1 }) }} />
      </div>
      <div className="cs-cp-bottom">
        <div className="cs-cp-row">
          <span className="cs-cp-chip" role="group" aria-label={`Warna awal ${start}, warna sekarang ${hex}`}>
            <button type="button" className="cs-cp-chip-start" style={{ background: start }} aria-label={`Kembalikan ke warna awal ${start}`} aria-disabled={start === hex} onClick={() => { if (start !== hex) back() }} />
            <span className="cs-cp-chip-now" style={{ background: hex }} />
          </span>
          <input
            className="cs-cp-hex"
            value={text ?? hex}
            aria-label="Hex"
            aria-invalid={invalid || undefined}
            aria-describedby={invalid ? errId : undefined}
            spellCheck={false}
            autoComplete="off"
            autoCapitalize="off"
            placeholder="#RRGGBB"
            onChange={(e) => typed(e.target.value)}
            onKeyDown={(e) => {
              if (e.key !== "Enter") return
              e.preventDefault()
              const p = parseHex(text ?? hex)
              if (p) { setText(null); commit(p) } else setTried(true)
            }}
            onBlur={() => { setText(null); setTried(false) }}
          />
          {canPipette && <Button icon="pipette" label="Pilih warna dari layar" variant="text" size="small" onClick={pipette} />}
        </div>
        <div aria-live="polite">
          {invalid && <span className="cs-hint cs-hint-error" id={errId}><Icon name="alert" />Hex tidak valid</span>}
        </div>
      </div>
    </div>
  )
}
