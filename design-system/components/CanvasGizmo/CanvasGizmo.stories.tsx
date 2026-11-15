import type { Meta, StoryObj } from "@storybook/react-vite"
import { docs } from "../../lib/story.tsx"
import readme from "./README.md?raw"
import { CanvasGizmo } from "./CanvasGizmo.tsx"

const meta = {
  title: "Non-primitif/CanvasGizmo",
  component: CanvasGizmo,
  parameters: docs(readme),
  args: { kind: "linear" }
} satisfies Meta<typeof CanvasGizmo>

export default meta
type Story = StoryObj<typeof meta>

export const Linear: Story = {}
export const Radial: Story = { args: { kind: "radial", angle: 32 } }
export const Brush: Story = { args: { kind: "brush" } }
