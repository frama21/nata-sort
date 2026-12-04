import type { Meta, StoryObj } from "@storybook/react-vite"
import { fn } from "storybook/test"
import { APP_IDS } from "../../lib/apps.ts"
import { docs, useSuiteApp } from "../../lib/story.tsx"
import readme from "./README.md?raw"
import { Launcher } from "./Launcher.tsx"

const meta = {
  title: "Non-primitif/Launcher",
  component: Launcher,
  parameters: { ...docs(readme), suite: { stack: true } },
  args: { onOpen: fn(), onCreate: fn() },
  argTypes: { canOpenFolder: { control: "boolean" }, canDrop: { control: "boolean" }, canCreate: { control: "boolean" }, app: { control: "inline-radio", options: APP_IDS } },
  render: function Render(args) {
    const app = useSuiteApp()
    return <Launcher {...args} app={args.app ?? app} />
  }
} satisfies Meta<typeof Launcher>

export default meta
type Story = StoryObj<typeof meta>

/** Desktop (dua kolom). "Buka" atau target "Buka folder" menutup Launcher lalu memanggil `onOpen`; putar ulang untuk menampilkannya lagi. */
export const Playground: Story = {
  args: { demo: true }
}

/** Tanpa `onOpen`: menutup lalu masuk lagi setelah 900ms. Tombol di atas memutar ulang animasi masuk. */
export const ReplayDemo: Story = {
  name: "Putar ulang animasi",
  args: { demo: true, onOpen: undefined }
}

/** Belum ada project yang pernah dibuka. */
export const EmptyRecent: Story = {
  name: "Tanpa project terakhir",
  args: { recent: [] }
}

/** Versi 2, proyek baru: aksi utama "Proyek baru", tanpa seret folder. Dipakai di perangkat tanpa pemilih folder (HP untuk RONA dan KALA). */
export const NewOnly: Story = {
  name: "Versi proyek baru",
  args: { canOpenFolder: false, canCreate: true }
}

/** Versi 1, buka folder: aksi utama "Buka folder" dengan seret folder, tanpa "Proyek baru". Dipakai NATA, yang menyortir folder yang sudah ada. */
export const OpenOnly: Story = {
  name: "Versi buka folder",
  args: { canOpenFolder: true, canCreate: false }
}

/** Versi mobile (lebar 390px, `canDrop` mati): satu kolom, bingkai sebelum daftar terakhir, tombol selebar bingkai, tanpa seret-lepas (garis bingkai penuh, bukan putus-putus; tanpa petunjuk seret). Komponen mengikuti lebar wadahnya lewat container query, bukan lebar layar. */
export const Mobile: Story = {
  name: "Mobile",
  args: { canDrop: false },
  parameters: { suite: { stack: false } },
  render: function Render(args) {
    const app = useSuiteApp()
    return <div className="sb-phone"><Launcher {...args} app={args.app ?? app} /></div>
  }
}

/** Mobile, perangkat tanpa pemilih folder (RONA dan KALA di HP): "Proyek baru" menjadi aksi utama. */
export const MobileNewOnly: Story = {
  name: "Mobile, proyek baru",
  args: { canOpenFolder: false, canCreate: true, canDrop: false },
  parameters: { suite: { stack: false } },
  render: function Render(args) {
    const app = useSuiteApp()
    return <div className="sb-phone"><Launcher {...args} app={args.app ?? app} /></div>
  }
}

/** Mobile, NATA: hanya "Buka folder". */
export const MobileOpenOnly: Story = {
  name: "Mobile, buka folder",
  args: { canOpenFolder: true, canCreate: false, canDrop: false },
  parameters: { suite: { stack: false } },
  render: function Render(args) {
    const app = useSuiteApp()
    return <div className="sb-phone"><Launcher {...args} app={args.app ?? app} /></div>
  }
}

/** Layar penuh: Launcher di tengah layar (vertikal dan horizontal), kaki layar menempel di dasar. Begini posisi di NATA, RONA, dan KALA. */
export const Fullscreen: Story = {
  name: "Layar penuh (posisi di app)",
  parameters: { suite: { stack: false } },
  render: function Render(args) {
    const app = useSuiteApp()
    return (
      <div style={{ ["--screen-h" as string]: "640px", height: 640, overflow: "hidden", border: "1px solid var(--border)", borderRadius: 12 }}>
        <Launcher {...args} app={args.app ?? app} fullscreen footer={<><span>Fotomu tidak keluar dari perangkat ini.</span><span>Tentang</span><span>v2.10.0</span></>} />
      </div>
    )
  }
}

/** Layar penuh dengan satu project terakhir: kolom kiri rata atas dengan bingkai, kartu menempel 32 px di bawah kalimat dan setinggi isinya, bingkai tetap 320 px. */
export const FullscreenOneRecent: Story = {
  name: "Layar penuh, satu project",
  parameters: { suite: { stack: false } },
  args: { recent: [["Wedding Dita & Raka", "2 jam lalu, 1.284 file"]] },
  render: function Render(args) {
    const app = useSuiteApp()
    return (
      <div style={{ ["--screen-h" as string]: "640px", height: 640, overflow: "hidden", border: "1px solid var(--border)", borderRadius: 12 }}>
        <Launcher {...args} app={args.app ?? app} fullscreen footer={<><span>Fotomu tidak keluar dari perangkat ini.</span><span>Tentang</span><span>v2.10.0</span></>} />
      </div>
    )
  }
}
