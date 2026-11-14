import type { Meta, StoryObj } from "@storybook/react-vite"
import { docs } from "../../lib/story.tsx"
import readme from "./README.md?raw"
import { Select } from "./Select.tsx"

const meta = {
  title: "Primitif/Select",
  component: Select,
  parameters: docs(readme),
  args: { label: "Format", value: "JPEG" }
} satisfies Meta<typeof Select>

export default meta
type Story = StoryObj<typeof meta>

/** Ubah semua props lewat panel Controls. */
export const Playground: Story = {}

/** Beberapa select sebaris di pengaturan ekspor dan bahasa. */
export const Examples: Story = {
  name: "Contoh",
  render: () => (
    <div className="cs-row">
      <Select label="Format" value="JPEG" />
      <Select label="Ruang warna" value="sRGB" />
      <Select label="Bahasa" value="Bahasa Indonesia" />
    </div>
  )
}

/** Tanpa label, bila konteks sudah jelas dari judul baris di sebelahnya. */
export const WithoutLabel: Story = {
  name: "Tanpa label",
  args: { label: undefined, value: "Urut menurut tanggal potret" }
}
