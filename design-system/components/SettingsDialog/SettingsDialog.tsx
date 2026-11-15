import { useId, useState, type KeyboardEvent, type ReactNode } from "react"
import { APPS, type App } from "../../lib/apps.ts"
import { Button } from "../Button/Button.tsx"
import { Badge } from "../Badge/Badge.tsx"
import { Icon } from "../../lib/icons.tsx"
import { AppearanceSection, type AppearanceSectionProps } from "./AppearanceSection.tsx"

/** Bagian tetap suite, urut dari atas. Pintasan hanya muncul bila `shortcuts` diberikan; app boleh membuang Performa dan Penyimpanan bila tidak punya isi. */
export const SETTINGS_SECTIONS = [
  { id: "tentang", label: "Tentang" },
  { id: "tampilan", label: "Tampilan" },
  { id: "pintasan", label: "Pintasan" },
  { id: "performa", label: "Performa" },
  { id: "penyimpanan", label: "Penyimpanan" },
  { id: "perubahan", label: "Perubahan" }
] as const
export type SettingsSectionId = (typeof SETTINGS_SECTIONS)[number]["id"]

export interface ChangelogItem {
  /** Frasa tebal di awal ("Produk kini bernama RONA"); opsional. */
  lead?: string
  text: string
}

export interface ChangelogGroup {
  kind: "ditambah" | "diubah" | "diperbaiki"
  items: ChangelogItem[]
}

export interface ChangelogEntry {
  version: string
  /** Tanggal rilis, sudah diformat ("24 Okt 2026"). */
  date: string
  /** Rilis terbaru: titik berwarna aksen dan badge "Terbaru". */
  latest?: boolean
  /** Ringkasan satu sampai dua kalimat di bawah versi. */
  summary?: string
  groups: ChangelogGroup[]
}

const KIND_LABEL: Record<ChangelogGroup["kind"], string> = { ditambah: "Ditambah", diubah: "Diubah", diperbaiki: "Diperbaiki" }

export interface SettingsDialogProps extends Pick<AppearanceSectionProps, "theme" | "accent" | "reduceMotion" | "target"> {
  /** App pemilik: nama, aksen bawaan, dan teks petunjuk. */
  app?: App
  /** Bagian yang terbuka pertama kali. Bawaan: Tentang. */
  defaultSection?: SettingsSectionId
  /** Versi app, mis. "2.10.0". */
  version?: string
  /** Versi format database lokal. */
  dbFormat?: string
  /** Nama project yang sedang terbuka; kosong menampilkan "Belum ada yang dibuka." */
  project?: string
  /** Keadaan penyimpanan lokal: jenisnya ("OPFS"), apakah permanen, dan jumlah project. */
  storage?: { backend: string; persistent: boolean; projects: number }
  /** Catatan perubahan, terbaru di atas. */
  changelog?: ChangelogEntry[]
  /** Isi bagian Pintasan (panduan ShortcutHelp berkelompok). Tanpa ini tab Pintasan tidak ditampilkan. */
  shortcuts?: ReactNode
  /** Isi bagian milik app (select resolusi pratinjau, kualitas ekspor, switch notifikasi) menggantikan isi bawaan. */
  content?: Partial<Record<"performa", ReactNode>>
  /** Dipanggil saat tombol tutup ditekan. */
  onClose?: () => void
}

/** Baris nama dan nilai (Versi, Format database); pisahkan kelompok dengan `<hr className="cs-kv-sep" />`. */
export function KeyValue({ items }: { items: ReadonlyArray<readonly [string, ReactNode]> }) {
  return (
    <dl className="cs-kv">
      {items.map(([k, v]) => <div key={k} className="cs-kv-row"><dt>{k}</dt><dd>{v}</dd></div>)}
    </dl>
  )
}

/**
 * Pengaturan: daftar bagian di kiri (Tentang, Tampilan, Performa, Penyimpanan, Perubahan), isi di kanan.
 * HP: daftar menjadi baris tab di atas isi. Sama di tiga app; isi Performa dan Penyimpanan milik app.
 */
export function SettingsDialog({ app = "rona", defaultSection = "tentang", version, dbFormat, project, storage, changelog = [], shortcuts, content, theme, accent, reduceMotion, target, onClose }: SettingsDialogProps) {
  const sections = SETTINGS_SECTIONS.filter((s) => s.id !== "pintasan" || shortcuts)
  const [current, setCurrent] = useState<SettingsSectionId>(defaultSection)
  const uid = useId()
  const name = APPS[app].name

  const body: Record<SettingsSectionId, ReactNode> = {
    tentang: (
      <>
        <KeyValue items={[["Aplikasi", name], ["Versi", version ?? "-"], ["Format database", dbFormat ?? "-"]]} />
        <hr className="cs-kv-sep" />
        <KeyValue items={[["Project", project ?? "Belum ada yang dibuka."]]} />
        <hr className="cs-kv-sep" />
        <p style={{ margin: "0 0 var(--space-2)" }}>{name} berjalan sepenuhnya di browser kamu.</p>
        <p style={{ margin: 0, color: "var(--fg-muted)" }}>Foto dan video tidak keluar dari perangkat. Semua proses dan penyimpanan terjadi di sini.</p>
      </>
    ),
    pintasan: shortcuts,
    tampilan: <AppearanceSection app={app} theme={theme} accent={accent} reduceMotion={reduceMotion} target={target} />,
    performa: content?.performa ?? (
      <section aria-label="Performa">
        <div className="cs-sfield">
          <span className="cs-label">Resolusi pratinjau</span>
          <button type="button" className="cs-select" disabled aria-label="Resolusi pratinjau"><span>1920 px, seimbang</span><Icon name="chevron" /></button>
          <span className="cs-hint">Buka project untuk mengubah resolusi pratinjau.</span>
        </div>
        <div className="cs-sfield">
          <span className="cs-label">Kualitas ekspor bawaan</span>
          <button type="button" className="cs-select" aria-label="Kualitas ekspor bawaan"><span>85%, disarankan</span><Icon name="chevron" /></button>
          <span className="cs-hint">Titik awal slider kualitas untuk ekspor JPEG dan WebP baru.</span>
        </div>
        <div className="cs-sfield">
          <span className="cs-label">Render GPU</span>
          <button type="button" className="cs-select" aria-label="Render GPU"><span>Otomatis (disarankan)</span><Icon name="chevron" /></button>
          <span className="cs-hint cs-hint-success">WebGPU didukung di perangkat ini.</span>
          <span className="cs-hint">Otomatis memakai WebGPU, kembali ke WebGL2 bila gagal. Berlaku saat gambar dibuka berikutnya.</span>
        </div>
        <label className="cs-setting" style={{ cursor: "pointer" }}>
          <span className="cs-setting-text">
            <span className="cs-label">Beri tahu saat ekspor selesai</span>
            <span className="cs-hint">Notifikasi sistem untuk ekspor di latar belakang, saat tab ini tidak aktif.</span>
          </span>
          <input type="checkbox" role="switch" className="cs-switch" />
        </label>
        <div className="cs-sfield">
          <Button size="small">Atur ulang ke bawaan</Button>
          <span className="cs-hint">Mengembalikan tema, aksen, kualitas ekspor, dan tata letak panel.</span>
        </div>
      </section>
    ),
    penyimpanan: storage
      ? (
        <>
          <KeyValue items={[["Penyimpanan", storage.backend], ["Penyimpanan permanen", storage.persistent ? "Diizinkan" : "Belum diizinkan"], ["Project", String(storage.projects)]]} />
          {!storage.persistent && <p className="cs-hint cs-hint-warning" style={{ margin: "var(--space-3) 0 0" }}>Tanpa penyimpanan permanen, browser bisa menghapus data project saat penyimpanan penuh.</p>}
        </>
      )
      : <p style={{ margin: 0, color: "var(--fg-muted)" }}>Keadaan penyimpanan belum tersedia.</p>,
    perubahan: changelog.length === 0
      ? <p style={{ margin: 0, color: "var(--fg-muted)" }}>Belum ada catatan perubahan.</p>
      : (
        <div className="cs-changelog">
          {changelog.map((c) => (
            <article key={c.version} className="cs-changelog-entry" data-latest={c.latest ? "true" : undefined}>
              <h3 className="cs-changelog-head">
                <span>{`v${c.version}`}</span>
                <span className="cs-hint">{c.date}</span>
                {c.latest && <Badge tone="accent">Terbaru</Badge>}
              </h3>
              {c.summary && <p className="cs-changelog-summary">{c.summary}</p>}
              {c.groups.map((g) => (
                <div key={g.kind} className="cs-changelog-group">
                  <Badge tone="accent">{KIND_LABEL[g.kind]}</Badge>
                  <ul>{g.items.map((i) => <li key={i.text}>{i.lead && <strong>{i.lead}</strong>}{i.lead ? " " : ""}{i.text}</li>)}</ul>
                </div>
              ))}
            </article>
          ))}
        </div>
      )
  }

  // Panah memindah bagian dan fokus (pola tab vertikal; di HP daftar mendatar, panah kiri dan kanan ikut berlaku).
  const onKey = (e: KeyboardEvent<HTMLDivElement>) => {
    const i = sections.findIndex((s) => s.id === current)
    const step = e.key === "ArrowDown" || e.key === "ArrowRight" ? 1 : e.key === "ArrowUp" || e.key === "ArrowLeft" ? -1 : 0
    if (!step && e.key !== "Home" && e.key !== "End") return
    const last = sections.length - 1
    const n = e.key === "Home" ? 0 : e.key === "End" ? last : (i + step + last + 1) % (last + 1)
    e.preventDefault()
    setCurrent(sections[n].id)
    e.currentTarget.querySelectorAll<HTMLElement>('[role="tab"]')[n]?.focus()
  }

  return (
    <section role="dialog" aria-modal="true" aria-label="Pengaturan" className="cs-dialog cs-sd">
      <header className="cs-sd-head">
        <h2 className="cs-dialog-title">Pengaturan</h2>
        <Button variant="text" size="small" icon="x" label="Tutup" onClick={onClose} />
      </header>
      <div className="cs-sd-body">
        <div className="cs-sd-nav" role="tablist" aria-orientation="vertical" aria-label="Pengaturan" onKeyDown={onKey}>
          {sections.map((s) => (
            <button key={s.id} type="button" role="tab" id={`${uid}-${s.id}`} aria-selected={s.id === current} aria-controls={`${uid}-p`} tabIndex={s.id === current ? 0 : -1} className="cs-sd-item" onClick={() => setCurrent(s.id)}>
              {s.label}
            </button>
          ))}
        </div>
        <div className="cs-sd-panel" role="tabpanel" id={`${uid}-p`} aria-labelledby={`${uid}-${current}`}>{body[current]}</div>
      </div>
    </section>
  )
}
