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
 * translateX + scaleX dari lebar dasar 100px. Item ditandai `data-key`. Nilai yang tidak
 * cocok dengan item mana pun (belum ada pilihan) menyembunyikan indikator.
 */
export function useIndicator<B extends HTMLElement, I extends HTMLElement>(active: string) {
  const box = useRef<B>(null)
  const ink = useRef<I>(null)
  useLayoutEffect(() => {
    const b = box.current, i = ink.current
    if (!b || !i) return
    const el = b.querySelector<HTMLElement>(`[data-key="${CSS.escape(active)}"]`)
    // Tak ada item yang cocok (belum ada pilihan): sembunyikan, jangan tampil di posisi awal 100px.
    if (!el) { i.style.opacity = "0"; return }
    const appearing = i.style.opacity === "0"
    // Muncul lagi dari tersembunyi: langsung di tempatnya, tidak bergeser dari posisi lama.
    if (appearing) i.style.transition = "none"
    i.style.transform = `translateX(${el.offsetLeft}px) scaleX(${el.offsetWidth / 100})`
    // Transisi kembali satu frame kemudian, setelah lompatan tergambar (reflow paksa dibuang React Compiler).
    if (appearing) { i.style.opacity = ""; requestAnimationFrame(() => (i.style.transition = "")) }
  }, [active])
  return [box, ink] as const
}
