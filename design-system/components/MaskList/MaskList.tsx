import { Button } from "../Button/Button.tsx"
import { Menu } from "../Menu/Menu.tsx"
import { Select } from "../Select/Select.tsx"
import { Slider } from "../Slider/Slider.tsx"
import { Switch } from "../Switch/Switch.tsx"
import { Tabs } from "../Tabs/Tabs.tsx"
import { cx } from "../../lib/utils.ts"

export type MaskKind = "brush" | "linear" | "radial" | "subject" | "background"
export type Combine = "new" | "add" | "subtract" | "intersect"

export interface MaskItem {
  name: string
  kind: MaskKind
  hidden?: boolean
  inverted?: boolean
  /** Mask ke-2 dst. yang bergabung ke grup di atasnya. */
  combine?: Combine
  active?: boolean
}

export interface MaskListProps {
  masks: MaskItem[]
  /** Overlay merah di foto. */
  overlay?: boolean
  /** Batas jumlah mask tercapai: "Buat mask" nonaktif. */
  full?: boolean
}

const GLYPH: Record<Combine, string> = { new: "", add: "+", subtract: "−", intersect: "∩" }

function ShapeTab({ m, index }: { m: MaskItem; index: number }) {
  return (
    <div className="cs-mask-fields">
      {index > 0 && <div className="cs-mask-field"><span className="cs-label">Gabung</span><Select value={m.combine === "add" ? "Tambah" : m.combine === "subtract" ? "Kurangi" : m.combine === "intersect" ? "Irisan" : "Mask baru"} /></div>}
      <Slider label="Kepadatan" min={0} max={100} defaultValue={100} />
      {m.kind === "radial" && <><Slider label="Feather" min={0} max={100} defaultValue={50} /><Slider label="Sudut" min={-180} max={180} unit="°" /></>}
      {m.kind === "brush" && (
        <div className="cs-mask-brush">
          <p className="cs-mask-note">Lukis dengan K</p>
          <Switch label="Hapus" />
          <Slider label="Ukuran" min={5} max={300} defaultValue={60} />
          <Slider label="Feather" min={0} max={100} defaultValue={50} />
          <Slider label="Aliran" min={0} max={100} defaultValue={100} />
        </div>
      )}
    </div>
  )
}

function Row({ m, index }: { m: MaskItem; index: number }) {
  const part = index > 0 && m.combine && m.combine !== "new"
  return (
    <li className={cx("cs-mask", part && "cs-mask-part")} data-active={m.active ? "true" : undefined}>
      <div className="cs-mask-head">
        {part && <span className="cs-mask-glyph" title={`Bergabung ke grup di atas (${m.combine})`}>{GLYPH[m.combine!]}</span>}
        <Button variant="text" size="small" icon={m.hidden ? "eyeOff" : "eye"} label={`${m.hidden ? "Tampilkan" : "Sembunyikan"} mask ${m.name}`} aria-pressed={!m.hidden} />
        <button type="button" className="cs-mask-name" aria-current={m.active ? "true" : undefined}>{m.name}</button>
        <Button variant="text" size="small" icon="invert" label={`Balik mask ${m.name}`} aria-pressed={!!m.inverted} />
        <Button variant="text" size="small" color="danger" icon="trash" label={`Hapus mask ${m.name}`} />
      </div>
      {m.active && (
        <div className="cs-mask-body">
          {part
            ? <><Tabs variant="chip" label={m.name} items={["Bentuk"]} /><ShapeTab m={m} index={index} /><p className="cs-mask-note">Penyesuaian datang dari mask di atas.</p></>
            : m.kind === "brush"
            ? <><Tabs variant="chip" label={m.name} items={["Cahaya", "Warna", "Efek", "Bentuk"]} defaultValue="Bentuk" /><ShapeTab m={m} index={index} /></>
            : <><Tabs variant="chip" label={m.name} items={["Cahaya", "Warna", "Efek", "Bentuk"]} defaultValue="Cahaya" />
                <div className="cs-mask-fields"><Slider label="Exposure" min={-5} max={5} /><Slider label="Contrast" hint="Mengatur beda terang dan gelap di area mask." /><Slider label="Highlights" /><Slider label="Shadows" /></div></>}
        </div>
      )}
    </li>
  )
}

/** Panel masking RONA: buat mask, daftar mask dengan isi mask aktif, dan kaki panel. */
export function MaskList({ masks, overlay = true, full }: MaskListProps) {
  return (
    <div className="cs-masks">
      <Menu
        trigger="Buat mask"
        icon="plus"
        label="Buat mask"
        triggerProps={{ variant: "outlined", size: "small", block: true, disabled: full }}
        items={[
          { label: "Kuas", icon: "brush", kbd: "K" },
          { label: "Gradien linear", icon: "linear", kbd: "M" },
          { label: "Gradien radial", icon: "circle", kbd: "⇧M" },
          { separator: true },
          { heading: "Mask AI, di perangkat" },
          { label: "Pilih subjek", icon: "subject", badge: "AI" },
          { label: "Pilih latar", icon: "image", badge: "AI" }
        ]}
      />
      {full && <p className="cs-mask-note">Batas jumlah mask tercapai.</p>}
      {masks.length === 0
        ? <p className="cs-psec-empty">Belum ada mask. Buat satu untuk penyesuaian lokal.</p>
        : <ul className="cs-masklist">{masks.map((m, i) => <Row key={m.name} m={m} index={i} />)}</ul>}
      <div className="cs-masks-foot">
        <Switch label="Tampilkan overlay" defaultChecked={overlay} />
        <Button variant="text" size="small" color="danger" disabled={masks.length === 0}>Hapus semua mask</Button>
      </div>
    </div>
  )
}
