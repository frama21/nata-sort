import type { Meta, StoryObj } from "@storybook/react-vite"
import { docs } from "../../lib/story.tsx"
import readme from "./README.md?raw"
import { Badge, type BadgeDot, type BadgeTone } from "./Badge.tsx"

const TONES: BadgeTone[] = ["neutral", "accent"]
const DOTS: BadgeDot[] = ["success", "warning", "danger"]

const meta = {
  title: "Primitif/Badge",
  component: Badge,
  parameters: docs(readme),
  args: { children: "RAW" },
  argTypes: {
    tone: { control: "inline-radio", options: TONES },
    dot: { control: "select", options: [undefined, ...DOTS] }
  }
} satisfies Meta<typeof Badge>

export default meta
type Story = StoryObj<typeof meta>

/** Ubah semua props lewat panel Controls. */
export const Playground: Story = {}

/** Neutral untuk atribut file, accent untuk yang baru atau menonjol. */
export const Tones: Story = {
  name: "Tone",
  render: () => (
    <div className="cs-row">
      <Badge>RAW</Badge>
      <Badge>4K</Badge>
      <Badge tone="accent">Baru</Badge>
    </div>
  )
}

/** Titik warna hanya pendukung; kata tetap menyebut status. */
export const Dots: Story = {
  name: "Titik status",
  render: () => (
    <div className="cs-row">
      <Badge dot="success">Tersimpan</Badge>
      <Badge dot="warning">Belum diekspor</Badge>
      <Badge dot="danger">File hilang</Badge>
      <Badge tone="accent" dot="success">Terpilih</Badge>
    </div>
  )
}

/** NATA: folder tujuan sortir di kepala viewer, latar penuh warna folder. */
export const SortFolder: Story = {
  name: "Folder sortir (NATA)",
  render: () => (
    <div className="cs-row">
      {[1, 2, 3, 4, 5, 6, 7, 8].map((n) => <Badge key={n} folder={n}>{`Folder ${n}`}</Badge>)}
      <Badge>Belum disortir</Badge>
    </div>
  )
}
