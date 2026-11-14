import { useState, type KeyboardEvent } from "react"
import { useIndicator } from "../../lib/utils.ts"

export interface TabsProps {
  /** Nama daftar tab untuk pembaca layar (`aria-label`). */
  label: string
  /** Nama tab, satu atau dua kata, sentence case. */
  items: string[]
  /** Tab aktif saat pertama tampil. Bawaan: tab pertama. */
  defaultValue?: string
}

/** Tab untuk berpindah panel di area yang sama; panah kiri dan kanan berpindah tab. */
export function Tabs({ label, items, defaultValue }: TabsProps) {
  const [value, setValue] = useState(defaultValue ?? items[0] ?? "")
  const [box, ink] = useIndicator<HTMLDivElement, HTMLSpanElement>(value)

  function onKey(e: KeyboardEvent<HTMLDivElement>) {
    const step = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0
    if (!step) return
    const next = items[(items.indexOf(value) + step + items.length) % items.length]
    setValue(next)
    e.currentTarget.querySelector<HTMLElement>(`[data-key="${CSS.escape(next)}"]`)?.focus()
  }

  return (
    <div ref={box} className="cs-tabs" role="tablist" aria-label={label} onKeyDown={onKey}>
      {items.map((it) => (
        <button
          key={it}
          data-key={it}
          type="button"
          role="tab"
          className="cs-tab"
          aria-selected={it === value}
          tabIndex={it === value ? 0 : -1}
          onClick={() => setValue(it)}
        >
          {it}
        </button>
      ))}
      <span ref={ink} className="cs-tab-ink" aria-hidden="true" />
    </div>
  )
}
