import type { Meta, StoryObj } from "@storybook/react-vite"
import { docs } from "../../lib/story.tsx"
import readme from "./README.md?raw"
import { ShortcutHelp } from "./ShortcutHelp.tsx"

const meta = {
  title: "Non-primitif/ShortcutHelp",
  component: ShortcutHelp,
  parameters: docs(readme),
  args: {
    items: [
      { keys: ["1", "9"], label: "Pindahkan ke folder" },
      { keys: ["Shift 1", "Shift 5"], label: "Rating" },
      { keys: ["P"], label: "Dipilih" },
      { keys: ["X"], label: "Ditolak" },
      { keys: ["Shift 6", "Shift 9"], label: "Label" },
      { keys: ["Ctrl Z"], label: "Urungkan" }
    ]
  }
} satisfies Meta<typeof ShortcutHelp>

export default meta
type Story = StoryObj<typeof meta>

/** Layar sortir NATA: enam pintasan paling penting. Ubah isi lewat panel Controls. */
export const Playground: Story = {}

/** Layar edit RONA. */
export const Edit: Story = {
  name: "Edit foto",
  args: {
    items: [
      { keys: ["Y"], label: "Sebelum dan sesudah" },
      { keys: ["L"], label: "Lights out" },
      { keys: ["Shift 1", "Shift 5"], label: "Rating" },
      { keys: ["Ctrl Z"], label: "Urungkan" }
    ]
  }
}

/** Timeline KALA. */
export const Timeline: Story = {
  name: "Timeline video",
  args: {
    items: [
      { keys: ["Spasi"], label: "Putar" },
      { keys: ["J", "L"], label: "Mundur, maju" },
      { keys: ["K"], label: "Jeda" },
      { keys: ["S"], label: "Potong klip" },
      { keys: ["Ctrl Z"], label: "Urungkan" }
    ]
  }
}
