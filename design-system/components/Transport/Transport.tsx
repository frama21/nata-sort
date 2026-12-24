import { useState } from "react"
import { cssVars, cx } from "../../lib/utils.ts"
import { Button } from "../Button/Button.tsx"

export interface TransportProps {
  /** Posisi sekarang, mis. "0:12". */
  time?: string
  /** Durasi total, mis. "1:30". */
  duration?: string
  playing?: boolean
  /** Posisi awal bilah cari, 0 sampai 100. Diisi: bilah cari tampil di atas baris. */
  seek?: number
  /** Volume awal, 0 sampai 100. Diisi: tombol bisukan dan bilah volume tampil di kanan, sebelum layar penuh. */
  volume?: number
  /** Awalnya dibisukan (hanya bersama `volume`). */
  muted?: boolean
}

/** Bilah geser tanpa label (gaya Slider): isian dari kiri sampai nilai. */
function Range({ label, value, onChange, className }: {
  label: string
  value: number
  onChange: (value: number) => void
  className: string
}) {
  return (
    <input
      type="range"
      className={cx("cs-range", className)}
      aria-label={label}
      min={0}
      max={100}
      value={value}
      style={cssVars({ "--from": "0%", "--to": `${value}%` })}
      onChange={(e) => onChange(Number(e.target.value))}
    />
  )
}

/** Baris transport video di bawah area gambar kolom kanvas: timecode kiri, putar di tengah, layar penuh kanan. */
export function Transport({ time = "0:00", duration = "0:00", playing, seek, volume, muted = false }: TransportProps) {
  const [position, setPosition] = useState(seek ?? 0)
  const [level, setLevel] = useState(volume ?? 100)
  const [silent, setSilent] = useState(muted)
  return (
    <div className={cx("cs-transport", seek !== undefined && "cs-transport-seekable")} role="group" aria-label="Pemutaran">
      {seek !== undefined && <Range className="cs-transport-seek" label="Cari posisi" value={position} onChange={setPosition} />}
      <span className="cs-transport-time cs-num"><span>{time}</span> / {duration}</span>
      <div className="cs-transport-play">
        <Button variant="text" icon="prev" label="Bingkai sebelumnya" />
        <Button variant="tonal" icon={playing ? "pause" : "play"} label={playing ? "Jeda" : "Putar"} />
        <Button variant="text" icon="next" label="Bingkai berikutnya" />
      </div>
      <div className="cs-transport-end">
        {volume !== undefined && <>
          <Button variant="text" icon={silent || !level ? "volumeOff" : "volume"} label={silent || !level ? "Bunyikan" : "Bisukan"} onClick={() => setSilent(!silent)} />
          <Range className="cs-transport-volume" label="Volume" value={silent ? 0 : level} onChange={(value) => { setLevel(value); setSilent(false) }} />
        </>}
        <Button variant="text" icon="maximize" label="Layar penuh" />
      </div>
    </div>
  )
}
