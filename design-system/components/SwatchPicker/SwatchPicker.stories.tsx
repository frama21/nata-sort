import type { Meta, StoryObj } from "@storybook/react-vite"
import { docs } from "../../lib/story.tsx"
import readme from "./README.md?raw"
import { SwatchPicker } from "./SwatchPicker.tsx"

const TEXT = ["#ffffff", "#000000", "#ff3b30", "#ff9500", "#ffcc00", "#34c759", "#00c7be", "#007aff", "#af52de", "#ff2d55"].map((value) => ({ value }))

const meta = {
  title: "Primitif/SwatchPicker",
  component: SwatchPicker,
  parameters: docs(readme),
  args: { label: "Colour", colors: TEXT, value: "#ffffff", none: true, custom: true },
  decorators: [(S) => <div style={{ width: 360 }}><S /></div>]
} satisfies Meta<typeof SwatchPicker>

export default meta
type Story = StoryObj<typeof meta>

/** Warna teks/garis/bayangan (ColorRow KALA). */
export const TextColour: Story = {}

/** Latar: pipet, warna lain, lalu satu baris bergulir. */
export const Background: Story = { args: { label: "Color", none: false, eyedropper: true, scroll: true, value: "#000000", colors: ["#ffffff", "#b3b3b3", "#808080", "#404040", "#000000", "#f2c94c", "#f2994a", "#eb5757", "#2f80ed", "#27ae60"].map((value) => ({ value })) } }

/** Band HSL: titik bernama. */
export const HslBands: Story = { args: { label: "Colour", none: false, custom: false, value: "#f24b4b", colors: [["#f24b4b", "Red"], ["#f2994a", "Orange"], ["#f2d24a", "Yellow"], ["#4ac26b", "Green"], ["#4ac2c2", "Cyan"], ["#4a7bf2", "Blue"], ["#8f5af2", "Purple"], ["#e24ac2", "Magenta"]].map(([value, name]) => ({ value, name })) } }
