import type { Meta, StoryObj } from "@storybook/react-vite"
import { APP_IDS } from "../../lib/apps.ts"
import { docs, useSuiteApp } from "../../lib/story.tsx"
import readme from "./README.md?raw"
import { AppShell } from "./AppShell.tsx"

const meta = {
  title: "Non-primitif/AppShell",
  component: AppShell,
  parameters: { ...docs(readme), suite: { stack: true } },
  argTypes: { app: { control: "inline-radio", options: APP_IDS } },
  render: function Render(args) {
    const app = useSuiteApp()
    return <AppShell {...args} app={args.app ?? app} />
  }
} satisfies Meta<typeof AppShell>

export default meta
type Story = StoryObj<typeof meta>

/** Kerangka mengikuti app kolom; pilih app lewat Controls. */
export const Playground: Story = {}

/** NATA: folder tujuan sortir dengan pintasan angka di panel kiri. */
export const Nata: Story = { name: "NATA", args: { app: "nata" }, parameters: { ...docs(readme), suite: { single: true } } }

/** RONA: folder foto, terpilih "Ceremony". */
export const Rona: Story = { name: "RONA", args: { app: "rona" }, parameters: { ...docs(readme), suite: { single: true } } }

/** KALA: media bin dengan folder audio. */
export const Kala: Story = { name: "KALA", args: { app: "kala" }, parameters: { ...docs(readme), suite: { single: true } } }
