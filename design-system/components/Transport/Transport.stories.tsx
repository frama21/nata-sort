import type { Meta, StoryObj } from "@storybook/react-vite"
import { docs } from "../../lib/story.tsx"
import readme from "./README.md?raw"
import { Transport } from "./Transport.tsx"

const meta = {
  title: "Non-primitif/Transport",
  component: Transport,
  parameters: docs(readme),
  args: { time: "0:12", duration: "1:30" },
  render: (args) => <div style={{ maxWidth: 760, background: "var(--canvas)" }}><Transport {...args} /></div>
} satisfies Meta<typeof Transport>

export default meta
type Story = StoryObj<typeof meta>

export const Playground: Story = {}
export const Playing: Story = { args: { playing: true } }
