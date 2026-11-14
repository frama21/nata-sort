import type { App } from "../../lib/apps.ts"
import { Button } from "../Button/Button.tsx"
import { SuiteMark } from "../SuiteMark/SuiteMark.tsx"
import { SuiteSwitcher } from "../SuiteSwitcher/SuiteSwitcher.tsx"

export interface TopBarProps {
  /** App pemilik bilah: logo, aksen, dan app aktif di SuiteSwitcher. */
  app?: App
  /** Nama project (folder) yang sedang dibuka. */
  project?: string
  /** Path folder project, tampil redup di samping nama. */
  path?: string
  /** `false` menyembunyikan SuiteSwitcher (mis. layar sempit). */
  switcher?: boolean
}

/** Bilah atas yang sama di tiga app: logo, project, SuiteSwitcher, bantuan, pengaturan. */
export function TopBar({ app = "rona", project = "Wedding Dita & Raka", path = "D:/Proyek/2026-11-wedding", switcher = true }: TopBarProps) {
  return (
    <header className="cs-topbar" data-app={app}>
      <SuiteMark app={app} size={24} />
      <div className="cs-topbar-project">
        <span className="cs-topbar-name">{project}</span>
        <span className="cs-topbar-path">{path}</span>
      </div>
      <div className="cs-topbar-end">
        {switcher && <SuiteSwitcher current={app} />}
        <Button variant="text" size="small" icon="help" label="Pintasan dan bantuan" />
        <Button variant="text" size="small" icon="settings" label="Pengaturan" />
      </div>
    </header>
  )
}
