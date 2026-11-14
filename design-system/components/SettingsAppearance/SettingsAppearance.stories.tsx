import type { Meta, StoryObj } from "@storybook/react-vite"
import { useRef } from "react"
import { APP_IDS } from "../../lib/apps.ts"
import { docs, useSuiteApp } from "../../lib/story.tsx"
import readme from "./README.md?raw"
import { SettingsAppearance } from "./SettingsAppearance.tsx"

const meta = {
  title: "Non-primitif/SettingsAppearance",
  component: SettingsAppearance,
  parameters: docs(readme),
  argTypes: {
    app: { control: "inline-radio", options: APP_IDS },
    theme: { control: "inline-radio", options: [undefined, "dark", "light"] },
    accent: { control: "inline-radio", options: [undefined, ...APP_IDS] }
  },
  render: function Render(args) {
    const app = useSuiteApp()
    // Atribut dipasang di bingkai ini, bukan <html>, agar tema Storybook tidak ikut berubah
    const box = useRef<HTMLDivElement>(null)
    return (
      <div ref={box} style={{ padding: 16, borderRadius: 12, background: "var(--bg)", color: "var(--fg)", border: "1px solid var(--border)" }}>
        <SettingsAppearance key={JSON.stringify(args)} {...args} app={args.app ?? app} target={() => box.current} />
      </div>
    )
  }
} satisfies Meta<typeof SettingsAppearance>

export default meta
type Story = StoryObj<typeof meta>

/** Ganti tema, aksen, atau Kurangi animasi: hanya bingkai story yang berubah. */
export const Playground: Story = {}

/** Pengaturan bawaan: gelap, aksen app sendiri, animasi normal. */
export const Default: Story = {
  name: "Bawaan",
  args: { theme: "dark", reduceMotion: false }
}

/** Kurangi animasi menyala sejak awal. */
export const ReduceMotionOn: Story = {
  name: "Kurangi animasi menyala",
  args: { reduceMotion: true }
}
