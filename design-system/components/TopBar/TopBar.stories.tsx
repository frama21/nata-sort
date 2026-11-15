import { Button } from "../Button/Button.tsx"
import { SegmentedControl } from "../SegmentedControl/SegmentedControl.tsx"
import type { Meta, StoryObj } from "@storybook/react-vite"
import { APP_IDS } from "../../lib/apps.ts"
import { docs, useSuiteApp } from "../../lib/story.tsx"
import readme from "./README.md?raw"
import { TopBar } from "./TopBar.tsx"

const meta = {
  title: "Non-primitif/TopBar",
  component: TopBar,
  parameters: { ...docs(readme), suite: { stack: true } },
  args: { project: "Wedding Dita & Raka", path: "D:/Proyek/2026-11-wedding", switcher: true },
  argTypes: { app: { control: "inline-radio", options: APP_IDS } },
  render: function Render(args) {
    const app = useSuiteApp()
    return <TopBar {...args} app={args.app ?? app} />
  }
} satisfies Meta<typeof TopBar>

export default meta
type Story = StoryObj<typeof meta>

/** Satu bilah per app, ditumpuk. */
export const Playground: Story = {}

/** Tanpa SuiteSwitcher, mis. di layar sempit atau dialog layar penuh. */
export const WithoutSwitcher: Story = {
  name: "Tanpa SuiteSwitcher",
  args: { switcher: false }
}

/** Nama project dan path panjang dipotong dengan elipsis; ikon kanan tetap di tempat. */
export const LongProject: Story = {
  name: "Nama project panjang",
  args: {
    project: "Wedding Dita & Raka, akad dan resepsi Gedung Sasana Kriya, Jakarta Timur, 14 November 2026",
    path: "D:/Proyek/Klien/2026/11-November/2026-11-14-wedding-dita-raka-akad-resepsi/RAW"
  }
}

/** Project terbuka dengan alat tengah (tampilan Satu | Grid) dan tombol Tutup project. Di HP alat tengah hilang dan indikator aktivitas tampil. */
export const WithProjectTools: Story = {
  name: "Dengan alat tengah dan Tutup project",
  render: function Render(args) {
    const app = useSuiteApp()
    return (
    <TopBar
      {...args}
      app={args.app ?? app}
      onCloseProject={() => {}}
      center={<SegmentedControl label="Tampilan" options={[{ value: "single", label: "Satu", icon: "image" }, { value: "grid", label: "Grid", icon: "film" }]} />}
      activity={<><span className="cs-spinner" aria-hidden="true" />Menyimpan…</>}
    />
    )
  }
}

/** Layar edit (RONA Develop, KALA editor): Urungkan, Ulangi, dan satu aksi utama "Ekspor" di ujung kanan. */
export const EditScreen: Story = {
  name: "Layar edit dengan aksi utama",
  render: function Render(args) {
    const app = useSuiteApp()
    return (
      <TopBar
        {...args}
        app={args.app ?? app}
        center={<SegmentedControl label="Mode" options={[{ value: "lib", label: "Library" }, { value: "dev", label: "Develop" }]} defaultValue="dev" />}
        history={{ canRedo: false }}
        primary={<Button variant="flat" color="accent" size="small" prependIcon="download">Ekspor</Button>}
      />
    )
  }
}
