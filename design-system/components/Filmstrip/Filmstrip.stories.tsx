import type { Meta, StoryObj } from "@storybook/react-vite"
import { docs, useSuiteApp } from "../../lib/story.tsx"
import readme from "./README.md?raw"
import { Filmstrip } from "./Filmstrip.tsx"

const meta = {
  title: "Non-primitif/Filmstrip",
  component: Filmstrip,
  parameters: docs(readme),
  args: { count: 12, current: 2 },
  render: function Render(args) {
    const app = useSuiteApp()
    return <Filmstrip {...args} app={args.app ?? app} />
  }
} satisfies Meta<typeof Filmstrip>

export default meta
type Story = StoryObj<typeof meta>

/** Item ketiga sedang dilihat. */
export const Playground: Story = {}
