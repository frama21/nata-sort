import type { Meta, StoryObj } from "@storybook/react-vite"
import { docs } from "../../lib/story.tsx"
import readme from "./README.md?raw"
import { SelectionBar } from "./SelectionBar.tsx"

const meta = {
  title: "Non-primitif/SelectionBar",
  component: SelectionBar,
  parameters: docs(readme),
  args: { count: 3 }
} satisfies Meta<typeof SelectionBar>

export default meta
type Story = StoryObj<typeof meta>

/** Tiga foto terpilih dengan dua aksi. */
export const Playground: Story = {}
