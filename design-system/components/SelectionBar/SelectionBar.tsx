import { Button } from "../Button/Button.tsx"

export interface SelectionBarProps {
  /** Jumlah item terpilih. */
  count?: number
  /** Teks aksi, maksimal tiga; yang pertama aksi utama (tonal accent), lainnya outlined. */
  actions?: string[]
}

/** Bilah aksi pilihan: muncul di bawah Grid saat ada item terpilih. */
export function SelectionBar({ count = 3, actions = ["Pindahkan ke folder", "Beri rating"] }: SelectionBarProps) {
  return (
    <div className="cs-selbar" role="region" aria-label="Pilihan">
      <span className="cs-selbar-count cs-num">{count} terpilih</span>
      <div className="cs-selbar-actions">
        {actions.map((a, i) => <Button key={a} size="small" variant={i === 0 ? "tonal" : "outlined"} color={i === 0 ? "accent" : "neutral"}>{a}</Button>)}
      </div>
      <Button variant="text" size="small" icon="x" label="Batalkan pilihan" />
    </div>
  )
}
