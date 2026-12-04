import { useRef } from "react"
import type { Meta, StoryObj } from "@storybook/react-vite"
import { fn } from "storybook/test"
import { APP_IDS } from "../../lib/apps.ts"
import { docs, useSuiteApp } from "../../lib/story.tsx"
import readme from "./README.md?raw"
import { SETTINGS_SECTIONS, SettingsDialog, type ChangelogEntry } from "./SettingsDialog.tsx"

const CHANGELOG: ChangelogEntry[] = [
  {
    version: "2.10.0", date: "24 Okt 2026", latest: true,
    summary: "Produk kini bernama RONA, dengan logo baru dan Ember sebagai warnanya: bingkai bersudut lembut, foto asli, dan potongan editnya.",
    groups: [
      { kind: "diubah", items: [
        { lead: "Produk kini bernama RONA", text: "(sebelumnya LUMEN): antarmuka, judul halaman, nama pasang, dokumentasi, dan nama file. Project dan pengaturan lama tidak terbaca; foto kamu tidak tersentuh." },
        { lead: "Logo baru", text: "dengan wordmark huruf kecil bersudut lembut yang serasi dengan bingkainya." }
      ] },
      { kind: "diperbaiki", items: [{ text: "Toast tidak lagi menutupi toolbar saat keyboard terbuka." }] }
    ]
  },
  {
    version: "2.9.0", date: "2 Okt 2026",
    groups: [{ kind: "ditambah", items: [{ text: "Rating dan label di katalog." }, { text: "Pratinjau foto besar lebih cepat." }] }]
  }
]

const meta = {
  title: "Non-primitif/SettingsDialog",
  component: SettingsDialog,
  parameters: { ...docs(readme), suite: { single: true } },
  args: { onClose: fn(), version: "2.10.0", dbFormat: "1.0.0", storage: { backend: "OPFS (sistem file pribadi origin)", persistent: false, projects: 1 }, changelog: CHANGELOG },
  argTypes: {
    app: { control: "inline-radio", options: APP_IDS },
    defaultSection: { control: "inline-radio", options: SETTINGS_SECTIONS.map((s) => s.id) }
  },
  render: function Render(args) {
    const app = useSuiteApp()
    // Atribut tema dipasang di bingkai ini, bukan <html>, agar tema Storybook tidak ikut berubah.
    const box = useRef<HTMLDivElement>(null)
    return (
      <div ref={box} className="cs-scrim cs-scrim-static" data-open="true">
        <SettingsDialog key={JSON.stringify([args.app, args.defaultSection])} {...args} app={args.app ?? app} target={() => box.current} />
      </div>
    )
  }
} satisfies Meta<typeof SettingsDialog>

export default meta
type Story = StoryObj<typeof meta>

/** Lima bagian: Tentang, Tampilan, Performa, Penyimpanan, Perubahan. Panah atas dan bawah memindah bagian. Isi dialog bergulir sendiri, tinggi dialog tetap. */
export const Playground: Story = {}

/** Aplikasi, versi, format database, status project, dan satu kalimat privasi. */
export const About: Story = { name: "Tentang", args: { defaultSection: "tentang" } }

/** Bahasa, tema (ikon matahari dan bulan), warna aksen berupa lingkaran dengan centang, dan Kurangi animasi. Hanya bingkai story yang berubah. */
export const Appearance: Story = { name: "Tampilan", args: { defaultSection: "tampilan" } }

/** Jenis penyimpanan, izin permanen, dan jumlah project; peringatan kuning bila belum permanen. */
export const Storage: Story = { name: "Penyimpanan", args: { defaultSection: "penyimpanan" } }

/** Bagian Performa: select dengan petunjuk, status dukungan GPU, switch notifikasi, dan tombol atur ulang. */
export const Performance: Story = { name: "Performa", args: { defaultSection: "performa" } }

/** Garis waktu rilis: titik aksen untuk yang terbaru, badge jenis perubahan, frasa tebal di awal butir. */
export const Changelog: Story = { name: "Perubahan", args: { defaultSection: "perubahan" } }

/** Project terbuka: namanya tampil di bagian Tentang. */
export const WithProject: Story = { name: "Dengan project", args: { defaultSection: "tentang", project: "Pernikahan Dewi dan Raka" } }
