import { useState, type DragEvent, type ReactNode } from "react"
import { APPS, type App } from "../../lib/apps.ts"
import { Icon } from "../../lib/icons.tsx"
import { cssVars } from "../../lib/utils.ts"
import { Button } from "../Button/Button.tsx"
import { SuiteMark } from "../SuiteMark/SuiteMark.tsx"

/** Satu project terakhir: nama folder dan keterangan waktu buka serta jumlah file. */
export type RecentProject = readonly [name: string, meta: string]

const DEFAULT_RECENT: RecentProject[] = [
  ["Wedding Dita & Raka", "2 jam lalu, 1.284 file"],
  ["Prewed Bromo", "Kemarin, 642 file"],
  ["Produk kopi Senja", "3 hari lalu, 96 file"]
]

/** Bingkai logo yang menerima seret folder; tombol "Buka folder" di dalamnya adalah aksi utama (juga untuk keyboard). */
function DropTarget({ app, i = 0, onPick, onCreate, canOpenFolder, canCreate, canDrop }: { app: App; i?: number; onPick: () => void; onCreate: () => void; canOpenFolder: boolean; canCreate: boolean; canDrop: boolean }) {
  // NATA hanya menyortir isi satu folder; RONA dan KALA juga membaca subfolder hasil sortir NATA.
  const hint = app === "nata" ? "Atau seret folder project ke sini." : "Atau seret folder project ke sini. Subfolder hasil sortir ikut terbaca."
  const [over, setOver] = useState(false)
  const stop = (e: DragEvent) => e.preventDefault()
  return (
    <div
      className="cs-drop cs-enter"
      style={cssVars({ "--i": i })}
      data-app={app}
      data-over={String(over)}
      data-drop={String(canDrop && canOpenFolder)}
      onClick={canOpenFolder ? onPick : onCreate}
      {...(canDrop && canOpenFolder ? {
        onDragEnter: (e: DragEvent) => { stop(e); setOver(true) },
        onDragOver: stop,
        onDragLeave: () => setOver(false),
        onDrop: (e: DragEvent) => { stop(e); setOver(false) }
      } : {})}
    >
      {canOpenFolder && <span className="cs-drop-tile" aria-hidden="true"><Icon name="folder" size="lg" /></span>}
      <div className="cs-drop-actions">
        {canOpenFolder && <Button variant="flat" color="accent" size="large" prependIcon="folder" onClick={(e) => { e.stopPropagation(); onPick() }}>Buka folder</Button>}
        {canCreate && <Button variant={canOpenFolder ? "outlined" : "flat"} color={canOpenFolder ? "neutral" : "accent"} size="large" prependIcon="plus" onClick={(e) => { e.stopPropagation(); onCreate() }}>Proyek baru</Button>}
      </div>
      {canOpenFolder && canDrop && <span className="cs-hint cs-drop-hint">{over ? "Lepaskan untuk membuka folder." : hint}</span>}
    </div>
  )
}

export interface LauncherProps {
  /** App yang dirender: logo, kalimat tujuan, dan potongan di sudut target. */
  app?: App
  /** Project terakhir dibuka. Tanpa prop ini dipakai tiga contoh. */
  recent?: RecentProject[]
  /** Tampilkan tombol "Putar ulang animasi masuk" (khusus dokumentasi). */
  demo?: boolean
  /** Dipanggil 200ms setelah folder atau project terakhir dibuka, setelah animasi keluar. Tanpa ini Launcher masuk lagi setelah 900ms. */
  onOpen?: () => void
  /** Dipanggil dengan cara yang sama setelah "Proyek baru" ditekan. Bawaan memakai `onOpen`. */
  onCreate?: () => void
  /** Tampilkan "Buka folder" dan terima seret folder. Matikan di perangkat tanpa pemilih folder (HP untuk RONA dan KALA): "Proyek baru" menjadi aksi utama. */
  canOpenFolder?: boolean
  /** Terima seret-lepas folder (dan tampilkan petunjuknya). Matikan di layar sentuh: bingkai tidak lagi bergaris putus-putus karena bukan area lepas. Bawaan nyala. */
  canDrop?: boolean
  /** Layar penuh: Launcher berada di tengah layar secara vertikal dan horizontal (tinggi 100dvh), `footer` menempel di dasar. Dipakai app; mati hanya untuk dokumentasi komponen. */
  fullscreen?: boolean
  /** Baris kaki layar penuh: kalimat privasi, Tentang, dan versi, rata tengah. */
  footer?: ReactNode
  /** Layar penuh: tombol Bantuan di bilah atas kanan (membuka menu bantuan). */
  onHelp?: () => void
  /** Layar penuh: tombol Pengaturan di bilah atas kanan (membuka SettingsDialog). */
  onSettings?: () => void
  /** Tampilkan "Proyek baru". Bawaan: RONA dan KALA ya (project disimpan di penyimpanan browser), NATA tidak (NATA hanya menyortir folder yang ada). */
  canCreate?: boolean
}

/**
 * Layar pertama tiap app. Satu-satunya animasi masuk di suite (sekali per buka app): elemen naik 8px + fade 360ms,
 * jeda 60ms antar elemen; potongan logo di bingkai "Buka folder" masuk ke sudutnya. Menutup saat project dibuka:
 * fade + scale 0.98, 200ms (keluar lebih cepat dari masuk). Kurangi animasi: fade saja.
 */
export function Launcher({ app = "rona", recent = DEFAULT_RECENT, demo, onOpen, onCreate, canOpenFolder = true, canCreate = app !== "nata", canDrop = true, fullscreen, footer, onHelp, onSettings }: LauncherProps) {
  const [run, setRun] = useState(0)
  const [closing, setClosing] = useState(false)
  const replay = () => { setClosing(false); setRun((r) => r + 1) }
  const leave = (cb?: () => void) => {
    if (closing) return
    setClosing(true)
    if (cb) setTimeout(cb, 200)
    else setTimeout(replay, 900)
  }
  const open = () => leave(onOpen)
  const create = () => leave(onCreate ?? onOpen)
  const enter = (i: number) => cssVars({ "--i": i })
  return (
    <div className={fullscreen ? "cs-col cs-launcher-box cs-launcher-screen" : "cs-col cs-launcher-box"}>
      {fullscreen && (
        <div className="cs-launcher-top">
          <Button variant="text" size="small" icon="help" label="Bantuan" aria-haspopup="menu" onClick={onHelp} />
          <Button variant="text" size="small" icon="gear" label="Pengaturan" onClick={onSettings} />
        </div>
      )}
      {demo && (
        <div className="cs-row">
          <Button size="small" variant="text" prependIcon="undo" onClick={replay}>Putar ulang animasi masuk</Button>
        </div>
      )}
      {/* key berganti memasang ulang elemen sehingga animasi masuk diputar lagi */}
      <div key={run} className="cs-launcher" data-app={app} data-empty={String(recent.length === 0)} data-closing={String(closing)}>
        <div className="cs-launcher-head">
          <div className="cs-enter cs-launcher-logo" style={enter(0)}><SuiteMark app={app} variant="logo" size={40} /></div>
          <div className="cs-launcher-copy">
            <h1 className="display cs-enter" style={cssVars({ "--i": 1 }, { margin: 0 })}>{canOpenFolder ? "Buka folder untuk mulai" : "Buat proyek untuk mulai"}</h1>
            <p className="cs-enter" style={cssVars({ "--i": 2 }, { margin: 0, color: "var(--fg-muted)", maxWidth: "44ch" })}>{APPS[app].intro}</p>
          </div>
        </div>
        <DropTarget app={app} i={3} onPick={open} onCreate={create} canOpenFolder={canOpenFolder} canCreate={canCreate} canDrop={canDrop} />
        {recent.length > 0 && (
          <section className="cs-recent cs-enter" style={enter(4)} aria-label="Terakhir dibuka">
            <span className="cs-recent-head">Terakhir dibuka</span>
            {recent.map(([name, meta]) => (
              <div key={name} className="cs-recent-item">
                <button type="button" className="cs-recent-open" onClick={open} aria-label={`Buka ${name}`}>
                  <span className="cs-recent-tile" aria-hidden="true"><Icon name="folder" /></span>
                  <span className="cs-recent-text">
                    <span className="cs-recent-name">{name}</span>
                    <span className="cs-recent-meta">{meta}</span>
                  </span>
                </button>
                <Button variant="text" size="small" icon="more" label={`Aksi untuk ${name}`} aria-haspopup="menu" />
              </div>
            ))}
          </section>
        )}
      </div>
      {fullscreen && footer && <footer className="cs-launcher-foot">{footer}</footer>}
    </div>
  )
}
