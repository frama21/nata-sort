import type { Meta, StoryObj } from "@storybook/react-vite"
import { docs } from "../../lib/story.tsx"
import readme from "./README.md?raw"
import { FilterBar } from "./FilterBar.tsx"

const CHIPS = ["3 bintang ke atas", "Dipilih", "Label hijau", "Video"]

const meta = {
  title: "Non-primitif/FilterBar",
  component: FilterBar,
  parameters: docs(readme),
  args: { active: ["Dipilih"], count: 42 },
  argTypes: {
    active: { control: "check", options: CHIPS }
  }
} satisfies Meta<typeof FilterBar>

export default meta
type Story = StoryObj<typeof meta>

/** Ubah semua props lewat panel Controls. Klik chip untuk menyalakan atau mematikannya. */
export const Playground: Story = {
  // key: active hanya dibaca saat mount.
  render: (args) => <FilterBar key={(args.active ?? []).join()} {...args} />
}

/** Belum ada filter: semua file tampil. */
export const NoFilter: Story = {
  name: "Tanpa filter",
  args: { active: [], count: 128 }
}

/** Beberapa filter aktif sekaligus. */
export const Several: Story = {
  name: "Beberapa filter",
  args: { active: ["3 bintang ke atas", "Dipilih", "Label hijau"], count: 9 }
}

/** NATA: Rating, Label, dan Flag sebagai deret ikon langsung, tanpa dropdown. */
export const DeretIkon: Story = { args: { inline: true } }
