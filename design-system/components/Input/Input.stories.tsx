import type { Meta, StoryObj } from "@storybook/react-vite"
import { fn } from "storybook/test"
import { ICON_NAMES } from "../../lib/icons.tsx"
import { docs } from "../../lib/story.tsx"
import readme from "./README.md?raw"
import { Input } from "./Input.tsx"

const meta = {
  title: "Primitif/Input",
  component: Input,
  parameters: docs(readme),
  decorators: [(Story) => <div style={{ maxWidth: 360 }}><Story /></div>],
  args: { label: "Nama folder", placeholder: "Misalnya Ceremony", onChange: fn() },
  argTypes: {
    prependIcon: { control: "select", options: [undefined, ...ICON_NAMES] },
    prependInnerIcon: { control: "select", options: [undefined, ...ICON_NAMES] },
    appendInnerIcon: { control: "select", options: [undefined, ...ICON_NAMES] },
    appendIcon: { control: "select", options: [undefined, ...ICON_NAMES] }
  }
} satisfies Meta<typeof Input>

export default meta
type Story = StoryObj<typeof meta>

/** Ubah semua props lewat panel Controls. */
export const Playground: Story = {
  args: { hint: "Folder dibuat di dalam folder project." }
}

/** Label dan placeholder saja. Placeholder hanya contoh, bukan pengganti label. */
export const Default: Story = {
  name: "Bawaan"
}

/** Petunjuk singkat di bawah field, terhubung lewat `aria-describedby`. */
export const WithHint: Story = {
  name: "Dengan hint",
  args: { hint: "Folder dibuat di dalam folder project." }
}

/** Error menyebut apa yang salah dan cara memperbaikinya, tanpa minta maaf. */
export const WithError: Story = {
  name: "Error",
  args: { defaultValue: "Ceremony", error: "Folder Ceremony sudah ada. Pakai nama lain." }
}

/** Nonaktif, mis. saat folder project sedang dibaca. */
export const Disabled: Story = {
  name: "Nonaktif",
  args: { defaultValue: "Reception", disabled: true, hint: "Tunggu sampai folder selesai dibaca." }
}

/** Ikon di luar kotak: `prependIcon` sebelum field dan `appendIcon` sesudahnya. Sejajar dengan kotak, bukan dengan label atau hint. */
export const OuterIcons: Story = {
  name: "Ikon luar (prepend, append)",
  args: { label: "Folder tujuan", prependIcon: "folder", appendIcon: "info", hint: "Foto dipindahkan ke folder ini." }
}

/** Ikon di dalam kotak: `prependInnerIcon` di kiri teks dan `appendInnerIcon` di kanan. */
export const InnerIcons: Story = {
  name: "Ikon dalam (prepend-inner, append-inner)",
  args: { label: "Cari foto", placeholder: "Nama file atau label", prependInnerIcon: "search", appendInnerIcon: "flag" }
}

/** Keempat posisi sekaligus. */
export const AllSlots: Story = {
  name: "Semua posisi ikon",
  args: { label: "Cari di folder", placeholder: "Nama file", prependIcon: "folder", prependInnerIcon: "search", appendInnerIcon: "image", appendIcon: "help" }
}

/** Selama `loading`, spinner menggantikan ikon kanan-dalam dan `aria-busy` menyala. Teks tetap bisa diketik; kosongkan `loading` saat hasil tiba. */
export const Loading: Story = {
  name: "Loading",
  args: { label: "Cari foto", defaultValue: "pernikahan", prependInnerIcon: "search", loading: true, hint: "Mencari di 1.240 foto." }
}

/** Error dan nonaktif tetap terbaca dengan ikon: batas merah atau pudar mengikuti kotak, bukan ikonnya. */
export const IconsWithStates: Story = {
  name: "Ikon dengan error dan nonaktif",
  render: (args) => (
    <div className="cs-col">
      <Input {...args} label="Nama folder" prependInnerIcon="folder" defaultValue="Ceremony" error="Folder Ceremony sudah ada. Pakai nama lain." />
      <Input {...args} label="Nama folder" prependInnerIcon="folder" defaultValue="Reception" disabled hint="Tunggu sampai folder selesai dibaca." />
    </div>
  )
}
