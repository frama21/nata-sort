import { Icon, type IconName } from "../../lib/icons.tsx"

export interface AdjustItem { icon: IconName; label: string; active?: boolean; changed?: boolean }

/** Baris item penyesuaian bergulir menyamping (KALA Adjust): pilih item, lalu Slider atau halamannya tampil di bawah. */
export function AdjustRow({ label, items }: { label: string; items: AdjustItem[] }) {
  return (
    <div className="cs-adjrow" role="group" aria-label={label}>
      {items.map((it) => (
        <button key={it.label} type="button" className="cs-adj" aria-pressed={!!it.active}>
          <span className="cs-adj-icon"><Icon name={it.icon} size="lg" />{it.changed && <span className="cs-adj-dot" aria-label="diubah" />}</span>
          <span className="cs-adj-label">{it.label}</span>
        </button>
      ))}
    </div>
  )
}
