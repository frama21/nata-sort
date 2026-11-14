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
