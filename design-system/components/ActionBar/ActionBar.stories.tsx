import type { Meta, StoryObj } from "@storybook/react-vite"
import { docs } from "../../lib/story.tsx"
import readme from "./README.md?raw"
import { ActionBar } from "./ActionBar.tsx"

const meta = {
  title: "Non-primitif/ActionBar",
  component: ActionBar,
  parameters: docs(readme),
  render: (args) => <div style={{ maxWidth: 390 }}><ActionBar {...args} /></div>
} satisfies Meta<typeof ActionBar>

export default meta
type Story = StoryObj<typeof meta>

/** NATA mode Satu di HP: sebelumnya, sortir (utama), berikutnya. */
export const Playground: Story = {}
