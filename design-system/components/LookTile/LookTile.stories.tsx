import type { Meta, StoryObj } from "@storybook/react-vite"
import { docs } from "../../lib/story.tsx"
import readme from "./README.md?raw"
import { Tabs } from "../Tabs/Tabs.tsx"
import { LookStrip, LookTile } from "./LookTile.tsx"

const meta = {
  title: "Non-primitif/LookTile",
  component: LookTile,
  parameters: docs(readme),
  args: { name: "Hangat lembut", swatch: "#a0714f" }
} satisfies Meta<typeof LookTile>

export default meta
type Story = StoryObj<typeof meta>

export const Playground: Story = {}

/** Galeri preset HP: chip folder lalu strip tile. */
export const PresetGallery: Story = {
  decorators: [() => (
    <div style={{ width: 360, display: "grid", gap: 8 }}>
      <Tabs variant="chip" label="Folder preset" items={["Semua", "Bawaan", "Preset saya"]} />
      <LookStrip label="Preset">
        <LookTile name="Asli" swatch="#7d7d7d" />
        <LookTile name="Hangat lembut" swatch="#a0714f" applied />
        <LookTile name="Hitam putih" swatch="#5a5a5a" />
        <LookTile name="Dingin" swatch="#4f6f8f" loading />
      </LookStrip>
    </div>
  )]
}

/** Galeri LUT HP: "Tanpa", LUT user, lalu tile Impor. */
export const LutGallery: Story = {
  decorators: [() => (
    <LookStrip label="LUT">
      <LookTile name="Tanpa" swatch="#7d7d7d" applied />
      <LookTile name="Kodak 2383" swatch="#8a6a4a" />
      <LookTile name="Impor" importer />
    </LookStrip>
  )]
}
