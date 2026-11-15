import { Fragment } from "react"
import { Button } from "../Button/Button.tsx"
import { Icon, type IconName } from "../../lib/icons.tsx"

export interface Tool { icon: IconName; label: string; active?: boolean }
export interface ToolGroup { name: string; tools: Tool[] }

export interface ToolStripProps {
  /** Kelompok alat berurutan; tiap kelompok berlabel kecil di atasnya. */
  groups: ToolGroup[]
  /** Tingkat 2 (submenu atau alat klip terpilih): tombol kembali di awal. */
  back?: boolean
  /** Petunjuk satu baris di ujung kanan, mis. saat belum ada klip terpilih. */
  hint?: string
}

/** Bilah alat editor desktop (lebar 720 px ke atas): satu baris datar di antara kolom kanvas dan timeline. Di HP diganti ActionBar bertingkat. */
export function ToolStrip({ groups, back, hint }: ToolStripProps) {
  return (
    <div className="cs-toolstrip" role="toolbar" aria-label="Alat">
      {back && <><Button variant="text" icon="prev" label="Kembali" /><span className="cs-toolstrip-sep" aria-hidden="true" /></>}
      <div className="cs-toolstrip-scroll">
        {groups.map((g, i) => (
          <Fragment key={g.name}>
            {i > 0 && <span className="cs-toolstrip-sep" aria-hidden="true" />}
            <div className="cs-toolstrip-group" role="group" aria-label={g.name}>
              <span className="cs-toolstrip-label" aria-hidden="true">{g.name}</span>
              <div className="cs-toolstrip-row">
                {g.tools.map((t) => (
                  <button key={t.label} type="button" className="cs-tool" aria-pressed={t.active ?? undefined}>
                    <Icon name={t.icon} />
                    <span>{t.label}</span>
                  </button>
                ))}
              </div>
            </div>
          </Fragment>
        ))}
        {hint && <p className="cs-toolstrip-hint">{hint}</p>}
      </div>
    </div>
  )
}
