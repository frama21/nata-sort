import type { Meta, StoryObj } from "@storybook/react-vite"
import { docs } from "../../lib/story.tsx"
import readme from "./README.md?raw"
import { Tabs } from "./Tabs.tsx"

const meta = {
  title: "Primitif/Tabs",
  component: Tabs,
  parameters: docs(readme),
  args: { label: "Panel", items: ["Edit", "Riwayat", "Preset"] }
} satisfies Meta<typeof Tabs>

export default meta
type Story = StoryObj<typeof meta>

/** Ubah semua props lewat panel Controls. `key` memasang ulang tab agar `defaultValue` baru terlihat. */
export const Playground: Story = {
  render: (args) => <Tabs key={JSON.stringify(args)} {...args} />
}

/** Panel kanan RONA. Fokuskan tab aktif, lalu panah kiri dan kanan berpindah tab. */
export const Panel: Story = {
  name: "Panel dan keyboard",
  render: (args) => (
    <div className="cs-col">
      <Tabs {...args} />
      <p className="sb-caption">Tab memfokuskan tab aktif saja; panah kiri dan kanan berpindah tab dan berputar di ujung.</p>
    </div>
  )
}

/** Tab awal selain yang pertama, mis. kembali ke Riwayat setelah urungkan. */
export const DefaultValue: Story = {
  name: "Tab awal",
  args: { defaultValue: "Riwayat" }
}

/** Empat tab di inspector KALA. */
export const Inspector: Story = {
  name: "Inspector",
  args: { label: "Inspector", items: ["Video", "Audio", "Teks", "Efek"] }
}
