import type { Meta, StoryObj } from "@storybook/react-vite"
import { docs } from "../../lib/story.tsx"
import readme from "./README.md?raw"
import { CanvasToolbar } from "./CanvasToolbar.tsx"

const meta = {
  title: "Non-primitif/CanvasToolbar",
  component: CanvasToolbar,
  parameters: docs(readme),
  args: { zoom: 100 },
  render: (args) => <div className="cs-canvas-demo"><CanvasToolbar {...args} /></div>
} satisfies Meta<typeof CanvasToolbar>

export default meta
type Story = StoryObj<typeof meta>

/** Viewer: zoom dan pas layar. */
export const Playground: Story = {}

/** Layar edit pada lebar menengah: sebelum/sesudah dan pembuka panel kanan. */
export const EditMidWidth: Story = { name: "Layar edit, lebar menengah", args: { compare: true, panelToggle: true, zoom: 50 } }
