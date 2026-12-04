import type { App } from "../../lib/apps.ts"
import { Icon } from "../../lib/icons.tsx"
import { Kbd } from "../Kbd/Kbd.tsx"
import { MediaThumbnail } from "../MediaThumbnail/MediaThumbnail.tsx"
import { MetadataPanel } from "../MetadataPanel/MetadataPanel.tsx"
import { StatusBar } from "../StatusBar/StatusBar.tsx"
import { TopBar } from "../TopBar/TopBar.tsx"

/** Isi panel kiri contoh per app. NATA: folder tujuan sortir dengan pintasan angka. */
const LEFT: Record<App, string[]> = {
  rona: ["Semua foto", "Ceremony", "Reception", "Portrait"],
  nata: ["Ceremony", "Reception", "Detail", "Buang"],
  kala: ["Media", "Ceremony", "Reception", "Audio"]
}

export interface AppShellProps {
  /** App yang dirender: aksen, isi panel kiri, dan bilah atas. */
  app?: App
}

/** Kerangka layar kerja: TopBar, panel kiri, kanvas, panel kanan, StatusBar. */
export function AppShell({ app = "rona" }: AppShellProps) {
  return (
    <div className="cs-shell" data-app={app}>
      <TopBar app={app} />
      <div className="cs-shell-body">
        <aside className="cs-panel cs-panel-left" aria-label="Folder">
          <span className="cs-panel-title">{app === "kala" ? "Media bin" : "Folder"}</span>
          {LEFT[app].map((f, i) => (
            <button key={f} type="button" className="cs-menu-item" data-active={i === 1 ? "true" : undefined}>
              <Icon name={app === "kala" && i === 3 ? "film" : "folder"} />
              {f}
              {app === "nata" && <Kbd>{String(i + 1)}</Kbd>}
            </button>
          ))}
        </aside>
        <main className="cs-stage">
          <div className="cs-row" style={{ justifyContent: "center" }}>
            <MediaThumbnail app={app} name="IMG_0412.CR3" tone={0} selected rating={4} label="green" />
            <MediaThumbnail app={app} name="IMG_0413.CR3" tone={1} flag="pick" />
          </div>
        </main>
        <aside className="cs-panel cs-panel-right" aria-label="Info">
          <MetadataPanel />
        </aside>
      </div>
      <StatusBar />
    </div>
  )
}
