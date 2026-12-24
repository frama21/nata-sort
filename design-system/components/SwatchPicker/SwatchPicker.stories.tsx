import type { Meta, StoryObj } from "@storybook/react-vite"
import { fn } from "storybook/test"
import { docs, FOLDER_COLORS, FolderColorPopover, LABEL_SWATCHES } from "../../lib/story.tsx"
import readme from "./README.md?raw"
import { SwatchPicker } from "./SwatchPicker.tsx"

const TEXT = ["#ffffff", "#000000", "#ff3b30", "#ff9500", "#ffcc00", "#34c759", "#00c7be", "#007aff", "#af52de", "#ff2d55"].map((value) => ({ value }))

const meta = {
  title: "Primitif/SwatchPicker",
  component: SwatchPicker,
  parameters: docs(readme),
  args: { label: "Colour", colors: TEXT, value: "#ffffff", none: true, custom: true, onChange: fn() },
  // Ruang untuk kartu ColorPicker yang terbuka di bawah sel custom.
  decorators: [(S) => <div style={{ width: 360, minHeight: 360 }}><S /></div>]
} satisfies Meta<typeof SwatchPicker>

export default meta
type Story = StoryObj<typeof meta>

/** Warna teks/garis/bayangan (ColorRow KALA). Sel terakhir membuka ColorPicker. */
export const TextColour: Story = {}

/** Latar: pipet, warna custom, lalu satu baris bergulir. */
export const Background: Story = { args: { label: "Color", none: false, eyedropper: true, scroll: true, value: "#000000", colors: ["#ffffff", "#b3b3b3", "#808080", "#404040", "#000000", "#f2c94c", "#f2994a", "#eb5757", "#2f80ed", "#27ae60"].map((value) => ({ value })) } }

/** Band HSL: titik bernama. */
export const HslBands: Story = { args: { label: "Colour", none: false, custom: false, value: "#f24b4b", colors: [["#f24b4b", "Red"], ["#f2994a", "Orange"], ["#f2d24a", "Yellow"], ["#4ac26b", "Green"], ["#4ac2c2", "Cyan"], ["#4a7bf2", "Blue"], ["#8f5af2", "Purple"], ["#e24ac2", "Magenta"]].map(([value, name]) => ({ value, name })) } }

/** Baris label katalog: Tanpa warna, lima preset, sel custom. Popover menempel di sel. */
export const LabelRow: Story = {
  name: "Baris label",
  args: { label: "Label warna", colors: LABEL_SWATCHES, value: "none" }
}

/** Baris label ringkas di panel info 208 px: satu baris, lingkaran 22 px, tersebar rata. */
export const LabelRowCompact: Story = {
  name: "Baris label, ringkas",
  args: { label: "Label warna", colors: LABEL_SWATCHES, value: "none", compact: true },
  decorators: [(S) => <div style={{ width: 208, minHeight: 360 }}><S /></div>]
}

/** Label custom terpilih: lingkaran berisi warna itu, cincin pelangi tipis, dan cincin pilihan seperti preset. */
export const LabelRowCustom: Story = {
  name: "Baris label, warna custom terpilih",
  args: { label: "Label warna", colors: LABEL_SWATCHES, value: "#14b8a6" }
}

/** Palet folder: 7 preset dan sel custom dalam grid 4 x 2; panah kiri, kanan, atas, bawah memindah pilihan. */
export const FolderGrid: Story = {
  name: "Palet folder (grid 4 x 2)",
  args: { label: "Warna folder", none: false, colors: FOLDER_COLORS, value: "var(--folder-4)", columns: 4, customView: "replace" },
  decorators: [(S) => <div style={{ width: 200 }}><S /></div>]
}

/** Palet folder di popover dari tombol ⋮: sel custom mengganti grid dengan ColorPicker (Kembali), tanpa popover bersarang. */
export const FolderPopover: Story = {
  name: "Palet folder di popover",
  parameters: { suite: { single: true } },
  render: () => <div style={{ display: "flex", justifyContent: "flex-end", alignItems: "flex-start", width: 280, minHeight: 360 }}><FolderColorPopover /></div>
}
