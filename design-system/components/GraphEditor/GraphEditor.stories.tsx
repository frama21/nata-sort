import type { Meta, StoryObj } from "@storybook/react-vite"
import { docs } from "../../lib/story.tsx"
import readme from "./README.md?raw"
import { GraphEditor } from "./GraphEditor.tsx"

const meta = {
  title: "Non-primitif/GraphEditor",
  component: GraphEditor,
  parameters: docs(readme),
  args: { kind: "curve" },
  decorators: [(S) => <div style={{ width: 340 }}><S /></div>]
} satisfies Meta<typeof GraphEditor>

export default meta
type Story = StoryObj<typeof meta>

export const Curve: Story = {}
export const Speed: Story = { args: { kind: "speed" } }
export const Wheel: Story = { args: { kind: "wheel" } }
export const Scope: Story = { args: { kind: "scope" } }
