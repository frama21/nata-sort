import type { Meta, StoryObj } from "@storybook/react-vite"
import { docs } from "../../lib/story.tsx"
import readme from "./README.md?raw"
import { StatusBar } from "./StatusBar.tsx"

const meta = {
  title: "Non-primitif/StatusBar",
  component: StatusBar,
  parameters: { ...docs(readme), suite: { stack: true } },
  args: { saved: "Tersimpan", items: ["1.284 file", "12 terpilih", "Folder: Ceremony"] }
} satisfies Meta<typeof StatusBar>

export default meta
type Story = StoryObj<typeof meta>

/** Ubah status dan hitungan lewat Controls. */
export const Playground: Story = {}

/** Isi bawaan tanpa props: "Tersimpan", jumlah file, dan jumlah terpilih. */
export const Default: Story = {
  name: "Bawaan",
  args: { saved: undefined, items: undefined }
}

/** Hitungan khusus app, mis. KALA dengan durasi timeline. */
export const CustomItems: Story = {
  name: "Isi khusus",
  args: { saved: "Tersimpan 10.42", items: ["86 clip", "Timeline 12:48", "1080p 30 fps"] }
}

/** Sibuk: spinner dan pesan proses menggantikan "Tersimpan" sampai proses selesai. */
export const Busy: Story = { name: "Sibuk", args: { busy: "Menyortir 3 dari 10" } }
