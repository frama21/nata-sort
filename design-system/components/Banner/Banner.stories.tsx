import type { Meta, StoryObj } from "@storybook/react-vite"
import { docs } from "../../lib/story.tsx"
import { Button } from "../Button/Button.tsx"
import readme from "./README.md?raw"
import { Banner } from "./Banner.tsx"

const meta = {
  title: "Non-primitif/Banner",
  component: Banner,
  parameters: docs(readme),
  args: { tone: "warning", title: "3 file tidak ditemukan", children: "File dipindah di luar app. Metadata tetap tersimpan." },
  argTypes: {
    tone: { control: "inline-radio", options: ["info", "success", "warning", "danger"] },
    action: { control: false }
  }
} satisfies Meta<typeof Banner>

export default meta
type Story = StoryObj<typeof meta>

/** Ubah semua props lewat panel Controls. */
export const Playground: Story = {
  args: { action: <Button size="small">Cari ulang</Button> }
}

/** Empat nada tanpa tombol. Warning dan danger dibedakan garis tepi dan ikon, bukan hanya warna. */
export const Tones: Story = {
  name: "Semua nada",
  render: () => (
    <div className="cs-col">
      <Banner tone="info" title="Dibuka hanya baca">Project ini disimpan oleh versi yang lebih baru. Perbarui app untuk mengedit.</Banner>
      <Banner tone="success" title="Katalog dipulihkan">Rating dan label dari 128 file kembali seperti terakhir disimpan.</Banner>
      <Banner tone="warning" title="3 file tidak ditemukan">File dipindah di luar app. Metadata tetap tersimpan.</Banner>
      <Banner tone="danger" title="Katalog rusak">Dipulihkan dari cadangan terakhir. Perubahan 5 menit terakhir mungkin hilang.</Banner>
    </div>
  )
}

/** Tombol aksi di kanan, rata tengah vertikal terhadap banner. */
export const WithAction: Story = {
  name: "Dengan aksi",
  render: () => (
    <div className="cs-col">
      <Banner tone="info" title="Ada versi baru" action={<Button size="small">Muat ulang</Button>}>Perbarui untuk membuka project dari versi terbaru.</Banner>
      <Banner tone="success" title="Proxy siap" action={<Button size="small">Buka timeline</Button>}>12 klip 4K sekarang diputar dari proxy.</Banner>
      <Banner tone="warning" title="3 file tidak ditemukan" action={<Button size="small">Cari ulang</Button>}>File dipindah di luar app. Metadata tetap tersimpan.</Banner>
      <Banner tone="danger" title="Folder tidak bisa ditulis" action={<Button size="small">Pilih folder</Button>}>Edit tidak tersimpan. Pilih folder lain atau beri izin tulis.</Banner>
    </div>
  )
}

/** Judul saja, bila judulnya sudah cukup menjelaskan. */
export const TitleOnly: Story = {
  name: "Judul saja",
  args: { tone: "info", title: "Menyinkronkan katalog dengan folder", children: undefined }
}
