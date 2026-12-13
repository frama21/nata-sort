import type { Meta, StoryObj } from "@storybook/react-vite"
import { fn } from "storybook/test"
import { docs } from "../../lib/story.tsx"
import readme from "./README.md?raw"
import { SegmentedControl } from "./SegmentedControl.tsx"

const meta = {
  title: "Primitif/SegmentedControl",
  component: SegmentedControl,
  parameters: docs(readme),
  args: {
    label: "Mode pindah",
    options: [{ value: "copy", label: "Salin" }, { value: "move", label: "Pindahkan" }],
    onChange: fn()
  }
} satisfies Meta<typeof SegmentedControl>

export default meta
type Story = StoryObj<typeof meta>

/** Ubah semua props lewat panel Controls. `key` memasang ulang kontrol agar `defaultValue` baru terlihat. */
export const Playground: Story = {
  render: (args) => <SegmentedControl key={JSON.stringify(args)} {...args} />
}

/** Dua opsi: mode Salin atau Pindahkan di NATA. Tab untuk fokus, Spasi atau Enter untuk memilih. */
export const TwoOptions: Story = {
  name: "Dua opsi",
  render: (args) => (
    <div className="cs-col">
      <SegmentedControl {...args} />
      <p className="sb-caption">Tab berpindah ke tiap opsi, Spasi atau Enter memilih.</p>
    </div>
  )
}

/** Ikon di kiri teks, mis. jenis media yang ditampilkan di grid. */
export const WithIcons: Story = {
  name: "Dengan ikon",
  args: {
    label: "Jenis media",
    options: [{ value: "photo", label: "Foto", icon: "image" }, { value: "video", label: "Video", icon: "film" }, { value: "folder", label: "Folder", icon: "folder" }]
  }
}

/** Empat opsi, batas atas sebelum beralih ke Select: rasio di KALA. */
export const FourOptions: Story = {
  name: "Empat opsi",
  args: {
    label: "Rasio",
    defaultValue: "9:16",
    options: [{ value: "16:9", label: "16:9" }, { value: "9:16", label: "9:16" }, { value: "1:1", label: "1:1" }, { value: "4:5", label: "4:5" }]
  }
}

/** Lebar penuh di panel sempit (mis. Flag di panel Info RONA, 240 px): opsi sama lebar, label panjang memakai elipsis. */
export const Fill: Story = {
  name: "Lebar penuh",
  args: {
    label: "Tanda",
    fill: true,
    options: [{ value: "none", label: "Tidak ada" }, { value: "pick", label: "Dipilih" }, { value: "reject", label: "Ditolak" }]
  },
  render: (args) => <div style={{ width: 208 }}><SegmentedControl {...args} /></div>
}
