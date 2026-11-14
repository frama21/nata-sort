import type { Meta, StoryObj } from "@storybook/react-vite"
import { fn } from "storybook/test"
import { ICON_NAMES } from "../../lib/icons.tsx"
import { docs } from "../../lib/story.tsx"
import readme from "./README.md?raw"
import { Menu, type MenuItem } from "./Menu.tsx"

const PHOTO_ACTIONS: MenuItem[] = [
  { label: "Buka di RONA", icon: "image" },
  { label: "Tampilkan di folder", icon: "folder", active: true },
  { separator: true },
  { label: "Tulis file XMP", checked: true },
  { label: "Urungkan", kbd: "Ctrl Z" },
  { separator: true },
  { label: "Hapus dari disk", icon: "trash", danger: true }
]

const meta = {
  title: "Primitif/Menu",
  component: Menu,
  parameters: docs(readme),
  args: { trigger: "Aksi foto", icon: "image", label: "Aksi foto", items: PHOTO_ACTIONS, onPick: fn() },
  argTypes: {
    icon: { control: "select", options: [undefined, ...ICON_NAMES] }
  },
  // Ruang untuk lapisan menu yang terbuka di bawah pemicu.
  decorators: [(Story) => <div style={{ minHeight: 290 }}><Story /></div>]
} satisfies Meta<typeof Menu>

export default meta
type Story = StoryObj<typeof meta>

/** Ubah semua props lewat panel Controls. Klik di luar atau tekan Escape untuk menutup. */
export const Playground: Story = {
  args: { defaultOpen: true },
  // key: defaultOpen hanya dibaca saat mount, jadi render ulang saat control berubah.
  render: (args) => <Menu key={String(args.defaultOpen)} {...args} />
}

/** Keadaan awal di app: tertutup, klik pemicu untuk membuka. */
export const Closed: Story = {
  name: "Tertutup"
}

/** Tanpa `trigger`: daftar saja, untuk isi ContextMenu (klik kanan pada foto). Memuat item aktif, centang, pintasan, pemisah, dan danger. */
export const StaticList: Story = {
  name: "Daftar statis",
  args: { trigger: undefined }
}

/** Item centang untuk opsi tampilan yang bisa dinyalakan dan dimatikan. */
export const Checked: Story = {
  name: "Item centang",
  args: {
    trigger: "Tampilan",
    icon: "settings",
    label: "Tampilan",
    defaultOpen: true,
    items: [
      { label: "Nama file", checked: true },
      { label: "Rating dan label", checked: true },
      { label: "Durasi video", checked: false },
      { separator: true },
      { label: "Hanya yang dipilih", icon: "flag" }
    ]
  }
}

/** Pintasan tampil di kanan dengan Kbd; aksi menghapus tetap paling bawah, dipisah garis. */
export const Shortcuts: Story = {
  name: "Pintasan dan aksi hapus",
  args: {
    trigger: "Edit",
    icon: undefined,
    label: "Edit",
    defaultOpen: true,
    items: [
      { label: "Urungkan", icon: "undo", kbd: "Ctrl Z" },
      { label: "Cari foto", icon: "search", kbd: "Ctrl F" },
      { label: "Ekspor 24 foto", icon: "download", kbd: "Ctrl E" },
      { separator: true },
      { label: "Hapus 3 foto", icon: "trash", danger: true, kbd: "Del" }
    ]
  }
}
