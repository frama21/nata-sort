import type { Meta, StoryObj } from "@storybook/react-vite"
import { docs } from "../../lib/story.tsx"
import readme from "./README.md?raw"
import { Histogram } from "./Histogram.tsx"

const meta = {
  title: "Non-primitif/Histogram",
  component: Histogram,
  parameters: docs(readme),
  render: () => <div className="cs-panel-demo" style={{ padding: 16 }}><Histogram /></div>
} satisfies Meta<typeof Histogram>

export default meta
type Story = StoryObj<typeof meta>

/** Histogram contoh dengan baris eksposur. */
export const Playground: Story = {}
