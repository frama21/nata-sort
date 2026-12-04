import { Button } from "../Button/Button.tsx"

export interface TransportProps {
  /** Posisi sekarang, mis. "0:12". */
  time?: string
  /** Durasi total, mis. "1:30". */
  duration?: string
  playing?: boolean
}

/** Baris transport video di bawah area gambar kolom kanvas: timecode kiri, putar di tengah, layar penuh kanan. */
export function Transport({ time = "0:00", duration = "0:00", playing }: TransportProps) {
  return (
    <div className="cs-transport" role="group" aria-label="Pemutaran">
      <span className="cs-transport-time cs-num"><span>{time}</span> / {duration}</span>
      <div className="cs-transport-play">
        <Button variant="text" icon="prev" label="Bingkai sebelumnya" />
        <Button variant="tonal" icon={playing ? "pause" : "play"} label={playing ? "Jeda" : "Putar"} />
        <Button variant="text" icon="next" label="Bingkai berikutnya" />
      </div>
      <div className="cs-transport-end">
        <Button variant="text" icon="maximize" label="Layar penuh" />
      </div>
    </div>
  )
}
