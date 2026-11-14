import { useState, type DragEvent } from "react"
import { APPS, type App } from "../../lib/apps.ts"
import { Icon } from "../../lib/icons.tsx"
import { cssVars } from "../../lib/utils.ts"
import { Button } from "../Button/Button.tsx"
import { SuiteMark } from "../SuiteMark/SuiteMark.tsx"

/** Satu project terakhir: nama folder dan keterangan waktu buka serta jumlah file. */
export type RecentProject = readonly [name: string, meta: string]

const DEFAULT_RECENT: RecentProject[] = [
  ["Wedding Dita & Raka", "Dibuka 2 jam lalu, 1.284 file"],
  ["Prewed Bromo", "Dibuka kemarin, 642 file"],
  ["Produk kopi Senja", "Dibuka 3 hari lalu, 96 file"]
]

/** Target "Buka folder" berbentuk bingkai logo; menerima seret folder. */
function DropTarget({ app, i = 0, onPick }: { app: App; i?: number; onPick: () => void }) {
  // NATA hanya menyortir isi satu folder; RONA dan KALA juga membaca subfolder hasil sortir NATA.
  const hint = app === "nata" ? "Atau seret folder project ke sini." : "Atau seret folder project ke sini. Subfolder hasil sortir ikut terbaca."
  const [over, setOver] = useState(false)
  const stop = (e: DragEvent) => e.preventDefault()
  return (
    <button
      type="button"
      className="cs-drop cs-enter"
      style={cssVars({ "--i": i })}
      data-app={app}
      data-over={String(over)}
      onClick={onPick}
      onDragEnter={(e) => { stop(e); setOver(true) }}
      onDragOver={stop}
      onDragLeave={() => setOver(false)}
      onDrop={(e) => { stop(e); setOver(false) }}
    >
      <Icon name="folder" size="lg" />
      <span className="title">Buka folder</span>
      <span className="cs-hint cs-drop-hint">{hint}</span>
    </button>
  )
}

export interface LauncherProps {
  /** App yang dirender: logo, kalimat tujuan, dan potongan di sudut target. */
  app?: App
  /** Project terakhir dibuka. Tanpa prop ini dipakai tiga contoh. */
  recent?: RecentProject[]
  /** Tampilkan tombol "Putar ulang animasi masuk" (khusus dokumentasi). */
  demo?: boolean
  /** Dipanggil 200ms setelah project dibuka, setelah animasi keluar. Tanpa ini Launcher masuk lagi setelah 900ms. */
  onOpen?: () => void
}

/**
 * Layar pertama tiap app. Satu-satunya animasi masuk di suite (sekali per buka app): elemen naik 8px + fade 360ms,
 * jeda 60ms antar elemen; potongan logo di target "Buka folder" masuk ke sudutnya. Menutup saat project dibuka:
 * fade + scale 0.98, 200ms (keluar lebih cepat dari masuk). Kurangi animasi: fade saja.
 */
export function Launcher({ app = "rona", recent = DEFAULT_RECENT, demo, onOpen }: LauncherProps) {
  const [run, setRun] = useState(0)
  const [closing, setClosing] = useState(false)
  const replay = () => { setClosing(false); setRun((r) => r + 1) }
  const open = () => {
    if (closing) return
    setClosing(true)
    if (onOpen) setTimeout(onOpen, 200)
    else setTimeout(replay, 900)
  }
  const enter = (i: number) => cssVars({ "--i": i })
  return (
    <div className="cs-col">
      {demo && (
        <div className="cs-row">
          <Button size="small" variant="text" prependIcon="undo" onClick={replay}>Putar ulang animasi masuk</Button>
        </div>
      )}
      {/* key berganti memasang ulang elemen sehingga animasi masuk diputar lagi */}
      <div key={run} className="cs-launcher" data-app={app} data-closing={String(closing)}>
        <div className="cs-launcher-intro">
          <div className="cs-enter" style={enter(0)}><SuiteMark app={app} variant="logo" size={40} /></div>
          <h1 className="display cs-enter" style={cssVars({ "--i": 1 }, { margin: 0 })}>Buka folder untuk mulai</h1>
          <p className="cs-hint cs-enter" style={cssVars({ "--i": 2 }, { margin: 0, fontSize: 14, lineHeight: "20px", maxWidth: "40ch" })}>{APPS[app].intro}</p>
          {recent.length > 0 && <div className="cs-recent cs-enter" style={enter(4)}>
            <span className="cs-label" style={{ marginBottom: 4 }}>Terakhir dibuka</span>
            {recent.map(([name, meta]) => (
              <div key={name} className="cs-recent-item">
                <Icon name="folder" className="cs-tone-info" />
                <span className="cs-recent-text">
                  <span className="cs-recent-name">{name}</span>
                  <span className="cs-recent-meta">{meta}</span>
                </span>
                <Button size="small" variant="text" onClick={open}>Buka</Button>
              </div>
            ))}
          </div>}
        </div>
        <DropTarget app={app} i={3} onPick={open} />
      </div>
    </div>
  )
}
