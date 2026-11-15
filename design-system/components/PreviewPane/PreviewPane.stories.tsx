import type { Meta, StoryObj } from "@storybook/react-vite"
import { docs } from "../../lib/story.tsx"
import readme from "./README.md?raw"
import { PreviewPane } from "./PreviewPane.tsx"

const meta = {
  title: "Non-primitif/PreviewPane",
  component: PreviewPane,
  parameters: docs(readme),
  args: { idle: "Arahkan ke preset untuk pratinjau" },
  decorators: [(S) => <div style={{ width: 280 }}><S /></div>]
} satisfies Meta<typeof PreviewPane>

export default meta
type Story = StoryObj<typeof meta>

export const Idle: Story = {}
export const Rendering: Story = { args: { rendering: true, caption: "Hangat lembut" } }
export const Showing: Story = { args: { caption: "Hangat lembut", swatch: "#a0714f" } }
