import type { Meta, StoryObj } from "@storybook/react-vite"
import type { ComponentType } from "react"
import { APP_IDS, APPS, type App } from "../../lib/apps.ts"
import { docs, useSuiteApp } from "../../lib/story.tsx"
import readme from "./README.md?raw"
import { SelectionMark, type SelectionMarkProps } from "./SelectionMark.tsx"

/** `app` opsional di story: tanpa nilai mengikuti kolom app decorator. */
type Args = Omit<SelectionMarkProps, "app"> & { app?: App }

/** Bingkai item terpilih: garis 2px `--accent-strong` seperti thumbnail. */
const frame = { position: "relative", width: 120, height: 80, borderRadius: 12, background: "var(--canvas)", outline: "2px solid var(--accent-strong)", outlineOffset: -2 } as const

const meta = {
  title: "Primitif/SelectionMark",
  // app wajib di komponen, tapi di story kosong berarti ikut kolom decorator (lihat render)
  component: SelectionMark as ComponentType<Args>,
  parameters: docs(readme),
  argTypes: { app: { control: "inline-radio", options: APP_IDS } },
  render: function Render(args) {
    const app = useSuiteApp()
    return <div style={frame}><SelectionMark {...args} app={args.app ?? app} /></div>
  }
} satisfies Meta<Args>

export default meta
type Story = StoryObj<typeof meta>

/** Di sudut kanan atas item terpilih; bentuk mengikuti app kolom. */
export const Playground: Story = {}

/** Sebaris dengan teks, mis. label app atau legenda. */
export const Inline: Story = {
  name: "Sebaris dengan teks",
  render: function Render(args) {
    const app = useSuiteApp()
    const a = args.app ?? app
    return <span className="cs-app-label"><SelectionMark app={a} inline />{APPS[a].name}</span>
  }
}

/** Titik RONA, kotak NATA, batang KALA berdampingan. */
export const AllApps: Story = {
  name: "Ketiga bentuk",
  parameters: { ...docs(readme), suite: { single: true } },
  render: () => (
    <div className="cs-row" style={{ gap: 24 }}>
      {APP_IDS.map((a) => (
        <div key={a} className="cs-col" data-app={a}>
          <div style={frame}><SelectionMark app={a} /></div>
          <p className="sb-caption">{APPS[a].name}</p>
        </div>
      ))}
    </div>
  )
}
