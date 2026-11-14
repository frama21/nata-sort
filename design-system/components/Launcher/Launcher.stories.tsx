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
  args: { onOpen: fn() },
  argTypes: { app: { control: "inline-radio", options: APP_IDS } },
  render: function Render(args) {
    const app = useSuiteApp()
    return <Launcher {...args} app={args.app ?? app} />
  }
} satisfies Meta<typeof Launcher>

export default meta
type Story = StoryObj<typeof meta>

/** "Buka" atau target "Buka folder" menutup Launcher lalu memanggil `onOpen`; putar ulang untuk menampilkannya lagi. */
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
