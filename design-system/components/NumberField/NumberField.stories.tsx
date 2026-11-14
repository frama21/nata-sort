import type { Meta, StoryObj } from "@storybook/react-vite"
import { docs } from "../../lib/story.tsx"
import readme from "./README.md?raw"
import { NumberField } from "./NumberField.tsx"

const meta = {
  title: "Primitif/NumberField",
  component: NumberField,
  parameters: docs(readme),
  args: { label: "Kualitas", defaultValue: "90", unit: "%" }
} satisfies Meta<typeof NumberField>

export default meta
type Story = StoryObj<typeof meta>

/** Ubah semua props lewat panel Controls. `key` memasang ulang field agar nilai awal baru terlihat. */
export const Playground: Story = {
  render: (args) => <NumberField key={JSON.stringify(args)} {...args} />
}

/** Satuan selalu di kanan; desimal memakai koma. */
export const Units: Story = {
  name: "Satuan",
  render: () => (
    <div className="cs-row">
      <NumberField label="Lebar" defaultValue="3840" unit="px" />
      <NumberField label="Kualitas" defaultValue="90" unit="%" />
      <NumberField label="Durasi" defaultValue="4,0" unit="dtk" />
      <NumberField label="Frame rate" defaultValue="25" unit="fps" />
    </div>
  )
}

/** Petunjuk di bawah field untuk batas nilai. */
export const WithHint: Story = {
  name: "Dengan hint",
  args: { label: "ISO", defaultValue: "800", unit: undefined, hint: "Antara 100 dan 12800." }
}
