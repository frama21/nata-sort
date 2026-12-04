import type { Meta, StoryObj } from "@storybook/react-vite"
import { docs, useSuiteApp } from "../../lib/story.tsx"
import readme from "./README.md?raw"
import { Progress } from "./Progress.tsx"

const meta = {
  title: "Primitif/Progress",
  component: Progress,
  parameters: docs(readme),
  args: { label: "Mengekspor", value: 62 },
  argTypes: { value: { control: { type: "range", min: 0, max: 100, step: 1 } } }
} satisfies Meta<typeof Progress>

export default meta
type Story = StoryObj<typeof meta>

/** Ubah semua props lewat panel Controls. */
export const Playground: Story = {}

/** Awal, tengah, dan selesai. */
export const Values: Story = {
  name: "0, 50, 100",
  render: () => (
    <div className="cs-col" style={{ gap: 16 }}>
      <Progress label="Membaca folder" value={0} />
      <Progress label="Mengekspor 24 foto" value={50} />
      <Progress label="Render selesai" value={100} />
    </div>
  )
}

/** Isian memakai `--accent` tiap app; nilai berbeda per kolom. */
export const PerApp: Story = {
  name: "Per app",
  render: function Render(args) {
    const app = useSuiteApp()
    return <Progress {...args} value={app === "nata" ? 24 : app === "rona" ? 62 : 88} />
  }
}
