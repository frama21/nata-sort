import type { Meta, StoryObj } from "@storybook/react-vite"
import { docs } from "../../lib/story.tsx"
import readme from "./README.md?raw"
import { ListGroup, ListRow } from "./ListRow.tsx"

const meta = {
  title: "Non-primitif/ListRow",
  component: ListRow,
  parameters: docs(readme),
  args: { label: "Moody portrait" },
  decorators: [(S) => <div style={{ width: 280 }}><ul className="cs-rowlist"><S /></ul></div>]
} satisfies Meta<typeof ListRow>

export default meta
type Story = StoryObj<typeof meta>

export const Playground: Story = {}

/** Daftar preset: kelompok bawaan dan milik user; baris user punya aksi hapus. */
export const Presets: Story = {
  decorators: [() => (
    <div style={{ width: 280 }}>
      <ListGroup title="Bawaan">
        <ListRow label="Hitam putih kontras" />
        <ListRow label="Hangat lembut" selected />
      </ListGroup>
      <ListGroup title="Preset saya">
        <ListRow label="Moody portrait" actions={[{ icon: "trash", label: "Hapus preset Moody portrait", danger: true }]} />
      </ListGroup>
    </div>
  )]
}

/** History: label dan waktu tabular, terbaru di atas, baris awal redup. */
export const History: Story = {
  decorators: [() => (
    <ul className="cs-rowlist" style={{ width: 280 }}>
      <ListRow label="Mask density 50" meta="10.42" selected />
      <ListRow label="Exposure +0,35" meta="10.41" />
      <ListRow label="Import" muted />
    </ul>
  )]
}

/** Snapshot: nama dan tanggal dua baris, aksi pulihkan dan hapus. */
export const Snapshots: Story = {
  decorators: [() => (
    <ul className="cs-rowlist" style={{ width: 280 }}>
      <ListRow label="Sebelum hitam putih" meta="15 Nov 2026" twoLine actions={[{ icon: "restore", label: "Pulihkan snapshot Sebelum hitam putih" }, { icon: "trash", label: "Hapus snapshot Sebelum hitam putih", danger: true }]} />
    </ul>
  )]
}
