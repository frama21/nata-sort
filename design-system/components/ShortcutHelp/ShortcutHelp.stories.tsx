import type { Meta, StoryObj } from "@storybook/react-vite"
import { docs } from "../../lib/story.tsx"
import readme from "./README.md?raw"
import { ShortcutHelp, type ShortcutGroup } from "./ShortcutHelp.tsx"

const SORT: ShortcutGroup[] = [
  { title: "Sortir", items: [
    { keys: ["1"], to: ["9"], label: "Pindahkan ke folder", description: "Angka sesuai urutan folder di panel kiri." },
    { keys: ["Mod", "Z"], label: "Urungkan", description: "Mengembalikan pemindahan terakhir." },
    { keys: ["Mod", "Shift", "Z"], label: "Ulangi" }
  ] },
  { title: "Rating dan label", items: [
    { keys: ["Shift", "1"], to: ["5"], label: "Beri rating", description: "Tekan lagi untuk melepas. Shift 0 mengosongkan." },
    { keys: ["Shift", "6"], to: ["9"], label: "Beri label warna", description: "Merah, kuning, hijau, biru. Ungu lewat menu." },
    { keys: ["P"], label: "Tandai dipilih" },
    { keys: ["X"], label: "Tandai ditolak" }
  ] },
  { title: "Navigasi", items: [
    { keys: ["←"], or: ["→"], label: "Foto sebelumnya atau berikutnya" },
    { keys: ["Spasi"], label: "Buka pratinjau besar" },
    { keys: ["Esc"], label: "Tutup pratinjau" }
  ] },
  { title: "Umum", items: [
    { keys: ["?"], label: "Buka panduan ini" },
    { keys: ["Mod", ","], label: "Buka Pengaturan" }
  ] }
]

const meta = {
  title: "Non-primitif/ShortcutHelp",
  component: ShortcutHelp,
  parameters: { ...docs(readme), suite: { stack: true } },
  args: {
    items: [
      { keys: ["1"], to: ["9"], label: "Pindahkan ke folder" },
      { keys: ["Shift", "1"], to: ["5"], label: "Rating" },
      { keys: ["P"], label: "Dipilih" },
      { keys: ["X"], label: "Ditolak" },
      { keys: ["Shift", "6"], to: ["9"], label: "Label" },
      { keys: ["Mod", "Z"], label: "Urungkan" }
    ]
  }
} satisfies Meta<typeof ShortcutHelp>

export default meta
type Story = StoryObj<typeof meta>

/** Legenda ringkas di bawah kanvas (layar sortir NATA): enam pintasan terpenting. Hanya tampil di pointer halus. */
export const Playground: Story = {}

/** Panduan lengkap berkelompok, dibuka lewat `?` atau dari Pengaturan: nama aksi di kiri, tombol di kanan, kelompok dengan judul. */
export const Guide: Story = {
  name: "Panduan berkelompok",
  args: { groups: SORT, title: "Pintasan keyboard", hint: "Tekan ? kapan saja untuk membuka panduan ini." }
}

/** Layar edit RONA, legenda ringkas. */
export const Edit: Story = {
  name: "Legenda edit foto",
  args: {
    items: [
      { keys: ["Y"], label: "Sebelum dan sesudah" },
      { keys: ["L"], label: "Lights out" },
      { keys: ["Shift", "1"], to: ["5"], label: "Rating" },
      { keys: ["Mod", "Z"], label: "Urungkan" }
    ]
  }
}

/** Timeline KALA, legenda ringkas; J dan L memakai "atau" karena satu aksi dengan dua arah. */
export const Timeline: Story = {
  name: "Legenda timeline video",
  args: {
    items: [
      { keys: ["Spasi"], label: "Putar" },
      { keys: ["J"], or: ["L"], label: "Mundur atau maju" },
      { keys: ["K"], label: "Jeda" },
      { keys: ["S"], label: "Potong klip" },
      { keys: ["Mod", "Z"], label: "Urungkan" }
    ]
  }
}
