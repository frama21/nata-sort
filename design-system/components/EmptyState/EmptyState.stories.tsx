import type { Meta, StoryObj } from "@storybook/react-vite"
import { fn } from "storybook/test"
import { ICON_NAMES } from "../../lib/icons.tsx"
import { docs } from "../../lib/story.tsx"
import { Button } from "../Button/Button.tsx"
import readme from "./README.md?raw"
import { EmptyState } from "./EmptyState.tsx"

const meta = {
  title: "Non-primitif/EmptyState",
  component: EmptyState,
  parameters: docs(readme),
  args: {
    icon: "folder",
    title: "Belum ada folder tujuan",
    children: "Tambah satu folder, lalu tekan angkanya untuk memindahkan foto ke sana.",
    action: <Button variant="flat" color="accent" prependIcon="plus" onClick={fn()}>Tambah folder</Button>
  },
  argTypes: {
    icon: { control: "select", options: ICON_NAMES },
    action: { control: false }
  }
} satisfies Meta<typeof EmptyState>

export default meta
type Story = StoryObj<typeof meta>

/** Ubah semua props lewat panel Controls. */
export const Playground: Story = {}

/** Media bin KALA yang masih kosong. */
export const EmptyBin: Story = {
  name: "Media bin kosong",
  args: {
    icon: "film",
    title: "Belum ada klip",
    children: "Buka folder berisi video untuk mulai menyusun timeline.",
    action: <Button variant="flat" color="accent" prependIcon="folder">Buka folder</Button>
  }
}

/** Filter tanpa hasil: tombol mengembalikan semua foto, bukan aksi utama accent. */
export const NoResults: Story = {
  name: "Tanpa hasil filter",
  args: {
    icon: "search",
    title: "Tidak ada foto yang cocok",
    children: "Tidak ada foto 5 bintang dengan label hijau di folder ini.",
    action: <Button>Hapus filter</Button>
  }
}

/** Tanpa tombol, bila langkah berikutnya ada di luar layar ini. */
export const WithoutAction: Story = {
  name: "Tanpa tombol",
  args: { icon: "image", title: "Belum ada foto dipilih", children: "Pilih foto di grid untuk melihat infonya.", action: undefined }
}

/** Satu layar gagal dirender: bar aplikasi tetap hidup, tombol mencoba lagi layar itu saja. */
export const ScreenFailed: Story = {
  name: "Layar gagal",
  args: {
    icon: "alert",
    role: "alert",
    title: "Layar ini gagal dimuat",
    children: "Terjadi kesalahan saat menampilkan layar ini. Pekerjaanmu aman.",
    action: <Button variant="flat" color="accent" prependIcon="restore">Coba lagi</Button>
  }
}

/** Potongan kode gagal diunduh: hanya muat ulang yang menolong. */
export const ChunkFailed: Story = {
  name: "Potongan kode gagal diunduh",
  args: {
    icon: "alert",
    role: "alert",
    title: "Layar ini gagal dimuat",
    children: "Koneksi terputus saat mengunduh layar ini. Muat ulang aplikasi untuk mencoba lagi.",
    action: <Button variant="flat" color="accent">Muat ulang</Button>
  }
}
