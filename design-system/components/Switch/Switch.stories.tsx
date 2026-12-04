import type { Meta, StoryObj } from "@storybook/react-vite"
import { docs } from "../../lib/story.tsx"
import readme from "./README.md?raw"
import { Switch } from "./Switch.tsx"

const meta = {
  title: "Primitif/Switch",
  component: Switch,
  parameters: docs(readme),
  args: { label: "Tampilkan clipping" }
} satisfies Meta<typeof Switch>

export default meta
type Story = StoryObj<typeof meta>

/** Ubah semua props lewat panel Controls. `key` memasang ulang sakelar agar `defaultChecked` baru terlihat. */
export const Playground: Story = {
  render: (args) => <Switch key={JSON.stringify(args)} {...args} />
}

/** Menyala dan mati. Label menyebut keadaan saat menyala. */
export const States: Story = {
  name: "Menyala dan mati",
  render: () => (
    <div className="cs-col">
      <Switch label="Kurangi animasi" defaultChecked />
      <Switch label="Tampilkan clipping" />
    </div>
  )
}
