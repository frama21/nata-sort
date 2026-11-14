import type { Meta, StoryObj } from "@storybook/react-vite"
import { docs } from "../../lib/story.tsx"
import readme from "./README.md?raw"
import { Slider } from "./Slider.tsx"

const meta = {
  title: "Primitif/Slider",
  component: Slider,
  parameters: docs(readme),
  args: { label: "Eksposur", defaultValue: 12 }
} satisfies Meta<typeof Slider>

export default meta
type Story = StoryObj<typeof meta>

/** Ubah semua props lewat panel Controls. `key` memasang ulang slider agar `defaultValue` baru terlihat. */
export const Playground: Story = {
  render: (args) => <Slider key={JSON.stringify(args)} {...args} />
}

/** Bipolar -100 sampai 100 (bawaan): nilai positif diberi tanda +. Klik ganda kembali ke nilai awal. */
export const Bipolar: Story = {
  name: "Bipolar",
  render: () => (
    <div className="cs-col">
      <Slider label="Eksposur" defaultValue={12} />
      <Slider label="Kontras" defaultValue={-20} />
      <Slider label="Suhu warna" />
      <p className="sb-caption">Klik ganda pada slider mengembalikan nilai awal.</p>
    </div>
  )
}

/** Rentang 0 sampai 100 dengan satuan, mis. kualitas ekspor. */
export const ZeroToHundred: Story = {
  name: "0 sampai 100",
  args: { label: "Kualitas ekspor", min: 0, max: 100, defaultValue: 90, unit: "%" }
}

/** Rentang bebas: kecepatan klip KALA 25 sampai 400%. */
export const CustomRange: Story = {
  name: "Rentang bebas",
  args: { label: "Kecepatan", min: 25, max: 400, defaultValue: 100, unit: "%" }
}
