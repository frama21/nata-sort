import { Button } from "../Button/Button.tsx"
import { SegmentedControl } from "../SegmentedControl/SegmentedControl.tsx"
import { Icon, type IconName } from "../../lib/icons.tsx"
import { cssVars } from "../../lib/utils.ts"

export interface TimelineClip { start: number; length: number; label: string; selected?: boolean }
export interface TimelineTrack { name: string; kind: "video" | "audio" | "text"; clips: TimelineClip[] }

export interface TimelineProps {
  /** Trek dari atas ke bawah: video/overlay dulu, lalu teks, lalu audio. */
  tracks?: TimelineTrack[]
  /** Durasi yang tampil di penggaris (detik). */
  seconds?: number
  /** Posisi playhead (detik). */
  playhead?: number
}

const KIND_ICON: Record<TimelineTrack["kind"], IconName> = { video: "film", audio: "music", text: "type" }

/** Timeline editor: penggaris, kolom kepala trek, lajur klip, playhead, dan pil zoom di kanan bawah. */
export function Timeline({ tracks = [], seconds = 10, playhead = 0 }: TimelineProps) {
  const pct = (s: number) => `${(s / seconds) * 100}%`
  const empty = tracks.every((t) => t.clips.length === 0)
  return (
    <section className="cs-tl" aria-label="Timeline">
      <div className="cs-tl-corner">
        <SegmentedControl label="Tinggi trek" defaultValue="m" options={[{ value: "s", label: "S" }, { value: "m", label: "M" }, { value: "l", label: "L" }]} />
      </div>
      <div className="cs-tl-ruler cs-num" aria-hidden="true">
        {Array.from({ length: seconds + 1 }, (_, s) => (
          <span key={s} className="cs-tl-tick" style={{ left: pct(s) }}>{`0:${String(s).padStart(2, "0")}`}</span>
        ))}
      </div>
      {tracks.map((t) => (
        <div key={t.name} className="cs-tl-track" data-kind={t.kind}>
          <div className="cs-tl-head">
            <Icon name={KIND_ICON[t.kind]} />
            <span className="cs-tl-name">{t.name}</span>
            <span className="cs-tl-toggles">
              <Button variant="text" size="small" icon={t.kind === "audio" ? "volume" : "eye"} label={t.kind === "audio" ? "Bisukan trek" : "Sembunyikan trek"} />
              <Button variant="text" size="small" icon="lock" label="Kunci trek" />
            </span>
          </div>
          <div className="cs-tl-lane">
            {t.clips.length === 0 && <span className="cs-tl-drop">Seret media ke sini</span>}
            {t.clips.map((c) => (
              <button key={c.label} type="button" className="cs-tl-clip" aria-pressed={c.selected ?? false} style={{ left: pct(c.start), width: pct(c.length) }}>
                <span>{c.label}</span>
              </button>
            ))}
          </div>
        </div>
      ))}
      {empty && <p className="cs-tl-empty">Timeline masih kosong. Tambahkan media dari bilah alat atau seret file ke lajur.</p>}
      <div className="cs-tl-playhead" style={cssVars({ "--at": playhead / seconds })} aria-hidden="true" />
      <div className="cs-canvasbar cs-tl-zoom" role="toolbar" aria-label="Zoom timeline">
        <Button variant="text" size="small" icon="minus" label="Perkecil timeline" />
        <Button variant="text" size="small" icon="plus" label="Perbesar timeline" />
        <Button variant="text" size="small" icon="fit" label="Pas ke durasi" />
      </div>
    </section>
  )
}
