import type { Meta, StoryObj } from "@storybook/react-vite"
import { docs } from "../../lib/story.tsx"
import readme from "./README.md?raw"
import { TileGrid } from "./TileGrid.tsx"

const meta = {
  title: "Non-primitif/TileGrid",
  component: TileGrid,
  parameters: docs(readme),
  args: {
    label: "Adjustment presets",
    value: "Moody",
    tiles: [{ label: "None", none: true }, { label: "Bright", swatch: "#c9b48a" }, { label: "Moody", swatch: "#4d4a5c" }, { label: "Punchy", swatch: "#b0553a" }, { label: "Soft", swatch: "#a7a19a" }]
  },
  decorators: [(S) => <div style={{ width: 340 }}><S /></div>]
} satisfies Meta<typeof TileGrid>

export default meta
type Story = StoryObj<typeof meta>

export const Presets: Story = {}

/** LUT proyek: None, Impor .cube, lalu look proyek. */
export const Looks: Story = {
  args: { label: "Looks of the project", value: "None", tiles: [{ label: "None", none: true }, { label: "Import .cube", icon: "plus" }, { label: "Kodak 2383", swatch: "#8a6a4a" }] }
}

/** Font: tiga kolom, sampel "Aa". */
export const Fonts: Story = {
  args: { label: "Font", columns: 3, value: "Inter", tiles: ["System", "Inter", "Montserrat", "Playfair Display", "Roboto Mono", "Oswald"].map((f) => ({ label: f, sample: "Aa" })) }
}

/** Transisi: empat kolom, thumbnail 16:10 (animasi sampel berulang di app). */
export const Transitions: Story = {
  args: { label: "Transition", columns: 4, ratio: 16 / 10, value: "Dissolve", tiles: ["None", "Dissolve", "Fade through black", "Slide left", "Slide right", "Wipe", "Zoom"].map((l, i) => i ? { label: l, swatch: "#5d6b7a" } : { label: l, none: true }) }
}

/** Satu baris bergulir: gaya teks siap pakai. */
export const Row: Story = {
  args: { label: "Ready-made styles", columns: 0, value: "Outline", tiles: ["Plain", "Outline", "Thick outline", "Drop shadow", "Soft glow", "Neon", "Black box"].map((l) => ({ label: l, sample: "Aa" })) }
}
