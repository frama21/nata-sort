import { useLayoutEffect, useRef, type CSSProperties } from "react"

export function cx(...parts: Array<string | false | null | undefined>): string {
  return parts.filter(Boolean).join(" ")
}

/** Gaya dengan custom property CSS (`--fill`, `--dot`, ...), yang tidak ada di tipe CSSProperties. */
export function cssVars(vars: Record<`--${string}`, string | number>, base?: CSSProperties): CSSProperties {
  return { ...base, ...vars } as CSSProperties
}

/**
 * Indikator yang bergeser (SegmentedControl, Tabs): satu elemen, transform saja,
 * translateX + scaleX dari lebar dasar 100px. Item ditandai `data-key`.
 */
export function useIndicator<B extends HTMLElement, I extends HTMLElement>(active: string) {
  const box = useRef<B>(null)
  const ink = useRef<I>(null)
  useLayoutEffect(() => {
    const b = box.current, i = ink.current
    if (!b || !i) return
    const el = b.querySelector<HTMLElement>(`[data-key="${CSS.escape(active)}"]`)
    if (!el) return
    i.style.transform = `translateX(${el.offsetLeft}px) scaleX(${el.offsetWidth / 100})`
  }, [active])
  return [box, ink] as const
}
