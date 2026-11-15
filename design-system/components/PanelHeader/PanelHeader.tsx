import type { ReactNode } from "react"
import { Button } from "../Button/Button.tsx"

export interface PanelHeaderProps {
  title: string
  /** Slot kiri: aksi bagian ini (Reset, Apply to all), Button `text` `small`. */
  start?: ReactNode
  /** Tombol kembali ke halaman induk (sub-halaman HSL, Graphs, Wheels, Look). */
  back?: string
  /** Tombol selesai berikon centang (sheet HP, Inspector). */
  done?: boolean
}

/** Kepala sub-halaman dan sheet panel: aksi kiri, judul di tengah, kembali atau selesai di kanan. */
export function PanelHeader({ title, start, back, done }: PanelHeaderProps) {
  return (
    <header className="cs-phead">
      <span className="cs-phead-start">{start}</span>
      <h2 className="cs-phead-title">{title}</h2>
      <span className="cs-phead-end">
        {back && <Button variant="text" size="small" icon="chevron" label={back} />}
        {done && <Button variant="text" size="small" icon="check" label="Selesai" />}
      </span>
    </header>
  )
}

/** Bar aksi di kaki panel (Reset, Hold to compare, Apply to all): membungkus bila sempit. */
export function PanelBar({ children }: { children: ReactNode }) {
  return <div className="cs-pbar">{children}</div>
}
