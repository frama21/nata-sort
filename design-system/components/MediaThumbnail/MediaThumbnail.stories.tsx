import type { Meta, StoryObj } from "@storybook/react-vite"
import { APP_IDS, LABEL_COLORS } from "../../lib/apps.ts"
import { docs, useSuiteApp } from "../../lib/story.tsx"
import readme from "./README.md?raw"
import { MediaThumbnail, type MediaThumbnailProps } from "./MediaThumbnail.tsx"

/** Satu baris thumbnail; tiap item menimpa args story. */
function Row({ args, items }: { args: MediaThumbnailProps; items: Partial<MediaThumbnailProps>[] }) {
  const app = useSuiteApp()
  return (
    <div className="cs-row" style={{ alignItems: "start" }}>
      {items.map((it, i) => <MediaThumbnail key={i} {...args} app={args.app ?? app} {...it} />)}
    </div>
  )
}

const meta = {
  title: "Non-primitif/MediaThumbnail",
  component: MediaThumbnail,
  parameters: docs(readme),
  args: { name: "IMG_0412.CR3", tone: 0, selected: true, rating: 4, label: "green" },
  argTypes: {
    app: { control: "inline-radio", options: APP_IDS },
    tone: { control: { type: "range", min: 0, max: 5, step: 1 } },
    rating: { control: { type: "range", min: 0, max: 5, step: 1 } },
    label: { control: "select", options: [undefined, ...LABEL_COLORS] },
    flag: { control: "inline-radio", options: [undefined, "pick", "reject"] }
  },
  render: function Render(args) {
    const app = useSuiteApp()
    // key: status pilihan disimpan di state, pasang ulang saat control `selected` berubah
    return <MediaThumbnail key={String(args.selected)} {...args} app={args.app ?? app} />
  }
} satisfies Meta<typeof MediaThumbnail>

export default meta
type Story = StoryObj<typeof meta>

/** Klik thumbnail untuk memilih atau melepas pilihan. */
export const Playground: Story = {}

/** Foto dengan rating dan label, video dengan durasi dan flag dipilih. */
export const PhotoAndVideo: Story = {
  name: "Foto dan video",
  render: (args) => <Row args={args} items={[{}, { name: "CLIP_0031.MP4", tone: 2, selected: false, rating: 0, label: undefined, duration: "0:42", flag: "pick" }]} />
}

/** Terpilih: garis 2px `--accent-strong` dan SelectionMark. Tidak terpilih: garis tipis `border`. */
export const Selection: Story = {
  name: "Terpilih dan tidak terpilih",
  args: { rating: 0, label: undefined },
  render: (args) => <Row args={args} items={[{ selected: true, name: "IMG_0412.CR3, terpilih" }, { selected: false, tone: 1, name: "IMG_0413.CR3" }]} />
}

/** Rating 1 sampai 5 bintang dalam chip gelap. */
export const Ratings: Story = {
  name: "Rating",
  args: { selected: false, label: undefined },
  render: (args) => <Row args={args} items={[1, 2, 3, 4, 5].map((r) => ({ rating: r, tone: r, name: `IMG_04${10 + r}.CR3` }))} />
}

/** Lima label warna katalog. */
export const Labels: Story = {
  name: "Label warna",
  args: { selected: false, rating: 0 },
  render: (args) => <Row args={args} items={LABEL_COLORS.map((l, i) => ({ label: l, tone: i, name: `IMG_05${20 + i}.CR3` }))} />
}

/** Flag dipilih (bendera) dan ditolak (silang). */
export const Flags: Story = {
  name: "Flag dipilih dan ditolak",
  args: { selected: false, rating: 0, label: undefined },
  render: (args) => <Row args={args} items={[{ flag: "pick", name: "IMG_0601.CR3" }, { flag: "reject", tone: 3, name: "IMG_0602.CR3" }]} />
}

/** Video: durasi di pojok kanan bawah, tanda katalog lain di kiri. */
export const Video: Story = {
  name: "Video dengan durasi",
  args: { selected: false, rating: 0, label: undefined },
  render: (args) => <Row args={args} items={[
    { name: "CLIP_0031.MP4", tone: 2, duration: "0:42" },
    { name: "CLIP_0032.MP4", tone: 4, duration: "12:08", rating: 5, label: "blue", flag: "pick", selected: true }
  ]} />
}

/** Nama file panjang dipotong dengan elipsis di satu baris. */
export const LongName: Story = {
  name: "Nama file panjang",
  args: { name: "2026-11-14_Wedding-Dita-Raka_Akad_Sony-A7IV_DSC09876-final-edit.ARW" }
}

/** NATA: chip folder tujuan sortir berlatar penuh warna folder, nama di dalamnya. */
export const SortFolder: Story = {
  name: "Folder sortir (NATA)",
  args: { app: "nata", rating: 0, label: undefined },
  render: (args) => <Row args={args} items={[{ folder: { name: "Keep", color: 4 } }, { folder: { name: "Klien terpilih", color: 1 }, rating: 5 }, { folder: { name: "Arsip", color: 6 }, tone: 2 }]} />
}

/** File asli hilang dari folder: gambar redup, chip peringatan di kiri atas; tetap bisa dipilih. */
export const Missing: Story = {
  name: "File asli tidak ditemukan",
  render: (args) => <Row args={args} items={[{ missing: true }, { missing: true, rating: 3, flag: "pick" }, { tone: 2 }]} />
}
