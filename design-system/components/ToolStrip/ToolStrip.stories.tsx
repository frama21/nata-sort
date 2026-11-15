import type { Meta, StoryObj } from "@storybook/react-vite"
import { docs } from "../../lib/story.tsx"
import readme from "./README.md?raw"
import { ToolStrip } from "./ToolStrip.tsx"

const meta = {
  title: "Non-primitif/ToolStrip",
  component: ToolStrip,
  parameters: docs(readme),
  args: {
    groups: [
      { name: "Tambah", tools: [{ icon: "image", label: "Media" }, { icon: "compare", label: "Overlay" }] },
      { name: "Audio", tools: [{ icon: "music", label: "Suara" }, { icon: "volume", label: "Ekstrak audio" }, { icon: "mic", label: "Rekam" }] },
      { name: "Teks", tools: [{ icon: "type", label: "Tambah teks" }, { icon: "film", label: "Teks film" }] },
      { name: "Kanvas", tools: [{ icon: "settings", label: "Atur" }, { icon: "fit", label: "Rasio" }, { icon: "sun", label: "Warna" }] }
    ],
    hint: "Pilih klip di timeline untuk melihat alatnya."
  }
} satisfies Meta<typeof ToolStrip>

export default meta
type Story = StoryObj<typeof meta>

/** Tingkat 1: belum ada klip terpilih. */
export const Playground: Story = {}

/** Tingkat 2: alat klip terpilih, satu alat aktif (panelnya terbuka). */
export const ClipTools: Story = {
  args: {
    back: true,
    hint: undefined,
    groups: [
      { name: "Edit", tools: [{ icon: "scissors", label: "Pisah" }, { icon: "fit", label: "Potong", active: true }, { icon: "trash", label: "Hapus" }] },
      { name: "Audio", tools: [{ icon: "volume", label: "Volume" }] }
    ]
  }
}
