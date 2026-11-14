import type { Meta, StoryObj } from "@storybook/react-vite"
import { fn } from "storybook/test"
import { docs } from "../../lib/story.tsx"
import readme from "./README.md?raw"
import { ConfirmDialog } from "./ConfirmDialog.tsx"

const meta = {
  title: "Non-primitif/ConfirmDialog",
  component: ConfirmDialog,
  parameters: docs(readme),
  args: {
    title: "Hapus folder Buang?",
    confirmLabel: "Hapus 36 foto",
    danger: true,
    children: "Folder dan 36 foto di dalamnya dihapus dari disk. Ini tidak bisa diurungkan.",
    onConfirm: fn(),
    onCancel: fn()
  }
} satisfies Meta<typeof ConfirmDialog>

export default meta
type Story = StoryObj<typeof meta>

/** Ubah semua props lewat panel Controls. */
export const Playground: Story = {}

/** Menghapus file atau folder: satu-satunya tempat `danger` menjadi isian tombol, dengan ikon tempat sampah. */
export const Danger: Story = {
  name: "Hapus (danger)"
}

/** Aksi tak bisa diurungkan yang tidak menghapus file: tombol konfirmasi accent. */
export const Normal: Story = {
  name: "Biasa",
  args: {
    title: "Timpa preset Hangat?",
    confirmLabel: "Timpa preset",
    danger: false,
    children: "Pengaturan preset lama diganti dengan edit foto ini. 18 foto yang memakai preset ini ikut berubah."
  }
}
