import type { Meta, StoryObj } from "@storybook/react-vite"
import { docs } from "../../lib/story.tsx"
import { Badge } from "../Badge/Badge.tsx"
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
