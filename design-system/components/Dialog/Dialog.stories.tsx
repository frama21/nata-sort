import type { Meta, StoryObj } from "@storybook/react-vite"
import { docs } from "../../lib/story.tsx"
import { Button } from "../Button/Button.tsx"
import { Input } from "../Input/Input.tsx"
import { SegmentedControl } from "../SegmentedControl/SegmentedControl.tsx"
import readme from "./README.md?raw"
import { Dialog } from "./Dialog.tsx"

const RATIOS = [{ value: "169", label: "16:9" }, { value: "916", label: "9:16" }, { value: "11", label: "1:1" }]

const meta = {
  title: "Primitif/Dialog",
  component: Dialog,
  parameters: docs(readme),
  args: {
    title: "Ganti nama folder",
    trigger: "Ganti nama folder",
    defaultOpen: true,
    actions: <><Button variant="text">Batal</Button><Button variant="flat" color="accent">Simpan</Button></>,
    children: <Input label="Nama" defaultValue="Ceremony" />
  },
  argTypes: {
    actions: { control: false },
    children: { control: false }
  }
} satisfies Meta<typeof Dialog>

export default meta
type Story = StoryObj<typeof meta>

/** Ubah semua props lewat panel Controls. Escape, klik scrim, atau tombol aksi menutup; tombol pemicu membuka lagi. */
export const Playground: Story = {
  // key: defaultOpen dan sheet hanya dibaca saat mount.
  render: (args) => <Dialog key={`${args.defaultOpen}-${args.sheet}`} {...args} />
}

/** Dialog modal di tengah (desktop): scrim fade, panel scale 0.96 ke 1. */
export const Modal: Story = {
  name: "Dialog modal"
}

/** Sheet bawah (HP): pegangan di atas, geser dari bawah dengan `ease-sheet`, aksi utama selebar sheet. */
export const Sheet: Story = {
  name: "Sheet bawah",
  args: {
    title: "Pilih rasio",
    trigger: "Pilih rasio",
    sheet: true,
    actions: <Button variant="flat" color="accent" block>Pakai 9:16</Button>,
    children: <SegmentedControl label="Rasio" options={RATIOS} />
  }
}

/** Tanpa `trigger`: panel tampil statis di atas scrim, untuk dokumentasi dan ConfirmDialog. */
export const Static: Story = {
  name: "Statis",
  args: { trigger: undefined }
}

/**
 * Sheet menempel (dock) untuk panel kerja di HP. Bukan varian komponen ini: app membangunnya dengan
 * Base UI non-modal. Gambar di bawah hanya acuan pegangan dan radius yang sama.
 */
export const Docked: Story = {
  name: "Catatan sheet menempel",
  args: {
    title: "Efek klip",
    trigger: undefined,
    sheet: true,
    actions: undefined,
    children: <SegmentedControl label="Rasio" options={RATIOS} defaultValue="916" />
  },
  render: (args) => (
    <div className="cs-col">
      <p className="sb-caption">
        Non-modal, tanpa scrim, tinggi maksimal 40dvh. Ketukan di luar panel tidak menutup; tutup lewat tombol, pegangan, atau Escape.
        Pakai aria-modal="false" dan data-modal="false" agar pintasan sortir dan edit tetap jalan.
        Latar gelap di bawah hanya bingkai dokumentasi, bukan scrim.
      </p>
      <Dialog {...args} />
    </div>
  )
}
