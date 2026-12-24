import type { Meta, StoryObj } from "@storybook/react-vite"
import { docs } from "../../lib/story.tsx"
import readme from "./README.md?raw"
import { Transport } from "./Transport.tsx"

const meta = {
  title: "Non-primitif/Transport",
  component: Transport,
  parameters: docs(readme),
  args: { time: "0:12", duration: "1:30" },
  render: (args) => <div style={{ maxWidth: 760, background: "var(--canvas)" }}><Transport {...args} /></div>
} satisfies Meta<typeof Transport>

export default meta
type Story = StoryObj<typeof meta>

export const Playground: Story = {}
export const Playing: Story = { args: { playing: true } }

/** Untuk memutar berkas video: bilah cari di atas baris. */
export const WithSeekBar: Story = { name: "Dengan bilah cari", args: { seek: 13 } }

/** Bilah cari dan suara. Di kolom sempit bilah volume disembunyikan, tombol bisukan tetap. */
export const WithSound: Story = { name: "Dengan suara", args: { seek: 13, volume: 80 } }

export const Muted: Story = { name: "Dibisukan", args: { seek: 13, volume: 80, muted: true } }
