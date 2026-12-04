import type { Meta, StoryObj } from "@storybook/react-vite"
import { docs } from "../../lib/story.tsx"
import readme from "./README.md?raw"
import { Kbd } from "./Kbd.tsx"

const meta = {
  title: "Primitif/Kbd",
  component: Kbd,
  parameters: docs(readme),
  args: { children: "Spasi" }
} satisfies Meta<typeof Kbd>

export default meta
type Story = StoryObj<typeof meta>

/** Ubah teks tombol lewat panel Controls. */
export const Playground: Story = {}

/** Pintasan yang sering muncul: rating, pratinjau, urungkan, pilih, tolak. */
export const Common: Story = {
  name: "Tombol umum",
  render: () => (
    <div className="cs-row">
      <Kbd>1</Kbd>
      <Kbd>Spasi</Kbd>
      <Kbd>Ctrl Z</Kbd>
      <Kbd>P</Kbd>
      <Kbd>X</Kbd>
    </div>
  )
}

/** Di dalam kalimat petunjuk, sebaris dengan teks. */
export const InText: Story = {
  name: "Dalam teks",
  render: () => <p className="cs-hint" style={{ margin: 0 }}>Tekan <Kbd>P</Kbd> untuk memilih foto, <Kbd>X</Kbd> untuk menolak.</p>
}
