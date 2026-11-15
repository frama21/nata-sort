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

/** Ikon luar dan dalam kotak, seperti Input. Ikon kanan-dalam berada di antara angka dan satuan. */
export const WithIcons: Story = {
  name: "Dengan ikon",
  render: () => (
    <div className="cs-row">
      <NumberField label="Lebar" defaultValue="3840" unit="px" prependIcon="image" />
      <NumberField label="Kualitas" defaultValue="90" unit="%" prependInnerIcon="image" appendInnerIcon="info" />
      <NumberField label="Durasi" defaultValue="4,0" unit="dtk" prependIcon="film" prependInnerIcon="film" appendIcon="help" />
    </div>
  )
}

/** Selama `loading`, spinner menggantikan ikon kanan-dalam; `aria-busy` menyala. */
export const Loading: Story = {
  name: "Loading",
  args: { label: "Ukuran file", defaultValue: "2,4", unit: "MB", prependInnerIcon: "download", loading: true, hint: "Menghitung ukuran ekspor." }
}
