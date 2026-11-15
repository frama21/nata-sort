import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react"
import { Kbd } from "../Kbd/Kbd.tsx"

export type TooltipSide = "top" | "right" | "bottom" | "left"

export interface TooltipProps {
  /** Keterangan singkat. */
  text: string
  /** Pintasan keyboard; selalu sertakan bila ada. */
  kbd?: string
  /** Sisi pilihan. Pindah ke sisi seberang bila tidak muat. */
  side?: TooltipSide
  /** Terbuka sejak awal (untuk dokumentasi). Tanpa `children`, gelembung tampil statis. */
  open?: boolean
  /** Pemicu: biasanya tombol ikon. */
  children?: ReactNode
}

// Pola Base UI: tooltip berikutnya dalam 300ms setelah satu tertutup muncul instan.
let tipClosedAt = 0
const OFFSET = 6, EDGE = 8
const OPPOSITE: Record<TooltipSide, TooltipSide> = { top: "bottom", bottom: "top", left: "right", right: "left" }
const finePointer = () => !window.matchMedia || window.matchMedia("(hover: hover) and (pointer: fine)").matches

/** Batas yang memotong: layar dipotong oleh setiap induk ber-overflow (panel, kotak gulir), bukan hanya viewport. */
function boundary(el: HTMLElement) {
  let l = 0, t = 0, r = document.documentElement.clientWidth, b = document.documentElement.clientHeight
  for (let p = el.parentElement; p && p !== document.body; p = p.parentElement) {
    if (getComputedStyle(p).overflow === "visible") continue
    const c = p.getBoundingClientRect()
    l = Math.max(l, c.left); t = Math.max(t, c.top); r = Math.min(r, c.right); b = Math.min(b, c.bottom)
  }
  return { l, t, r, b }
}

/** Pilih sisi, geser agar tetap 8px dari tepi batas (layar atau panel pemotong); ekor selalu menunjuk tengah pemicu. */
function placeTip(anchor: HTMLElement, tip: HTMLElement, want: TooltipSide) {
  const a = anchor.getBoundingClientRect(), tw = tip.offsetWidth, th = tip.offsetHeight
  const { l: bl, t: bt, r: br, b: bb } = boundary(anchor)
  const room = { top: a.top - bt, bottom: bb - a.bottom, left: a.left - bl, right: br - a.right }
  const need = { top: th + OFFSET + EDGE, bottom: th + OFFSET + EDGE, left: tw + OFFSET + EDGE, right: tw + OFFSET + EDGE }
  const side = room[want] >= need[want] ? want : room[OPPOSITE[want]] >= need[OPPOSITE[want]] ? OPPOSITE[want] : want
  let x: number, y: number, ax: number | null, ay: number | null
  if (side === "top" || side === "bottom") {
    const left = Math.max(bl + EDGE, Math.min(a.left + a.width / 2 - tw / 2, br - EDGE - tw))
    x = left - a.left; y = side === "top" ? -th - OFFSET : a.height + OFFSET
    ax = Math.max(10, Math.min(a.left + a.width / 2 - left, tw - 10)); ay = null
  } else {
    const top = Math.max(bt + EDGE, Math.min(a.top + a.height / 2 - th / 2, bb - EDGE - th))
    y = top - a.top; x = side === "left" ? -tw - OFFSET : a.width + OFFSET
    ay = Math.max(8, Math.min(a.top + a.height / 2 - top, th - 8)); ax = null
  }
  tip.style.left = x + "px"; tip.style.top = y + "px"
  tip.style.transformOrigin = side === "top" ? ax + "px 100%" : side === "bottom" ? ax + "px 0" : side === "left" ? "100% " + ay + "px" : "0 " + ay + "px"
  tip.setAttribute("data-side", side)
  const arrow = tip.querySelector<HTMLElement>(".cs-tip-arrow")
  if (arrow) { arrow.style.left = ax == null ? "" : ax + "px"; arrow.style.top = ay == null ? "" : ay + "px" }
}

/** Keterangan saat hover (jeda 300ms, pointer halus) atau fokus keyboard (langsung), dengan ekor ke pemicu. */
export function Tooltip({ text, kbd, side = "top", open: initialOpen, children }: TooltipProps) {
  const [open, setOpen] = useState(!!initialOpen)
  const [instant, setInstant] = useState(false)
  const anchor = useRef<HTMLSpanElement>(null), tip = useRef<HTMLSpanElement>(null), timer = useRef(0)
  useLayoutEffect(() => { if (anchor.current && tip.current) placeTip(anchor.current, tip.current, side) })
  useEffect(() => {
    if (!open) return
    const onWin = () => { if (anchor.current && tip.current) placeTip(anchor.current, tip.current, side) }
    window.addEventListener("resize", onWin); window.addEventListener("scroll", onWin, true)
    return () => { window.removeEventListener("resize", onWin); window.removeEventListener("scroll", onWin, true) }
  }, [open, side])
  const bubble = (arrow: ReactNode) => <span role="tooltip" className="cs-tooltip">{text}{kbd && <Kbd>{kbd}</Kbd>}{arrow}</span>
  if (!children) return bubble(null)

  function show(delay?: number) {
    clearTimeout(timer.current)
    const quick = Date.now() - tipClosedAt < 300
    if (quick || delay === 0) { setInstant(quick); setOpen(true); return }
    timer.current = window.setTimeout(() => { setInstant(false); setOpen(true) }, 300)
  }
  function hide() { clearTimeout(timer.current); if (open) tipClosedAt = Date.now(); setOpen(false) }

  return (
    <span
      ref={anchor}
      className="cs-tip-anchor"
      onPointerEnter={() => { if (finePointer()) show() }}
      onPointerLeave={hide}
      onFocus={(e) => { if (e.target.matches(":focus-visible")) show(0) }}
      onBlur={hide}
      onKeyDown={(e) => { if (e.key === "Escape") hide() }}
    >
      {children}
      <span ref={tip} className="cs-tip" data-open={String(open)} data-instant={String(instant)} aria-hidden={open ? undefined : "true"}>
        {bubble(<span className="cs-tip-arrow" aria-hidden="true" />)}
      </span>
    </span>
  )
}
