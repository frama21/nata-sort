import type { Meta, StoryObj } from "@storybook/react-vite"
import { docs, FOLDER_COLORS, FolderColorPopover } from "../../lib/story.tsx"
import { Badge } from "../Badge/Badge.tsx"
import { Kbd } from "../Kbd/Kbd.tsx"
import { Progress } from "../Progress/Progress.tsx"
import { MetadataPanel } from "../MetadataPanel/MetadataPanel.tsx"
import readme from "./README.md?raw"
import { PanelSection } from "./PanelSection.tsx"

const meta = {
  title: "Non-primitif/PanelSection",
  component: PanelSection,
  parameters: docs(readme),
  args: { title: "Folder sortir", icon: "folder" },
  render: (args) => <div className="cs-panel-demo"><PanelSection {...args} /></div>
} satisfies Meta<typeof PanelSection>

export default meta
type Story = StoryObj<typeof meta>

/** Kepala dengan ikon, judul, dan hitungan. */
export const Playground: Story = { args: { trailing: <Badge>0</Badge>, children: <p className="cs-psec-empty">Belum ada folder. Tambahkan minimal satu untuk mulai menyortir.</p> } }

/** Panel kanan: beberapa bagian ditumpuk, dipisah garis, tanpa kartu. */
export const RightPanel: Story = {
  name: "Panel kanan",
  render: () => (
    <div className="cs-panel-demo">
      <PanelSection title="Info foto" icon="image" subtitle="IMG_0412.CR3"><MetadataPanel /></PanelSection>
      <PanelSection title="Log terbaru" icon="undo" subtitle="3 operasi terakhir"><p className="cs-psec-empty">Foto yang kamu sortir tampil di sini.</p></PanelSection>
      <PanelSection title="Statistik" icon="done" trailing={<span className="cs-num cs-hint">25%</span>}><Progress label="Tersortir" value={25} /></PanelSection>
    </div>
  )
}

/** Terkunci sementara: sumber edit belum siap. Seluruh panel inert dan redup; status dibaca di penampil. */
export const Locked: Story = {
  name: "Terkunci sementara",
  render: () => (
    <div className="cs-panel-demo" data-locked="true" inert>
      <PanelSection title="Info foto" icon="image" subtitle="IMG_0412.CR3"><MetadataPanel /></PanelSection>
      <PanelSection title="Statistik" icon="done" trailing={<span className="cs-num cs-hint">25%</span>}><Progress label="Tersortir" value={25} /></PanelSection>
    </div>
  )
}

const FOLDERS = [["Ceremony", 128, "1", 0], ["Resepsi", 214, "2", 3], ["Detail", 41, "3", 6]] as const

/** Folder sortir NATA: kotak warna, nama, hitungan, Kbd, lalu ⋮. Di sini ⋮ langsung membuka "Ganti warna": 7 warna dan sel custom (4 x 2); sel custom mengganti grid dengan ColorPicker (Kembali). Di app, ⋮ membuka menu dulu. */
export const FolderColors: Story = {
  name: "Folder sortir, ganti warna",
  parameters: { suite: { single: true } },
  render: () => (
    <div className="cs-panel-demo" style={{ overflow: "visible", width: 240, minHeight: 380 }}>
      <PanelSection title="Folder sortir" icon="folder" trailing={<Badge>3</Badge>}>
        {FOLDERS.map(([name, count, key, i]) => (
          <div key={name} className="cs-row" style={{ flexWrap: "nowrap", gap: "var(--space-2)", minHeight: 40 }}>
            <span aria-hidden="true" style={{ width: 14, height: 14, borderRadius: 3, flex: "none", background: FOLDER_COLORS[i]!.value }} />
            <span style={{ flex: 1, minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{name}</span>
            <span className="cs-num cs-hint">{count}</span>
            <Kbd>{key}</Kbd>
            <FolderColorPopover defaultValue={FOLDER_COLORS[i]!.value} />
          </div>
        ))}
      </PanelSection>
    </div>
  )
}
