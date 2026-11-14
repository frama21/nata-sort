import type { Meta, StoryObj } from "@storybook/react-vite"
import { APP_IDS, APPS } from "../../lib/apps.ts"
import { docs, useSuiteApp } from "../../lib/story.tsx"
import readme from "./README.md?raw"
import { SuiteSwitcher } from "./SuiteSwitcher.tsx"

const meta = {
  title: "Non-primitif/SuiteSwitcher",
  component: SuiteSwitcher,
  parameters: docs(readme),
  argTypes: { current: { control: "inline-radio", options: APP_IDS } },
  render: function Render(args) {
    const app = useSuiteApp()
    return <SuiteSwitcher {...args} current={args.current ?? app} />
  }
} satisfies Meta<typeof SuiteSwitcher>

export default meta
type Story = StoryObj<typeof meta>

/** App aktif mengikuti kolom; ganti lewat Controls. */
export const Playground: Story = {}

/** App aktif bergantian NATA, RONA, KALA; tiap baris di dalam aksen app itu. */
export const CurrentPerApp: Story = {
  name: "App aktif per app",
  parameters: { ...docs(readme), suite: { single: true } },
  render: () => (
    <div className="cs-col" style={{ gap: 16 }}>
      {APP_IDS.map((a) => (
        <div key={a} className="cs-col" data-app={a}>
          <p className="sb-caption">{`Dibuka dari ${APPS[a].name}`}</p>
          <SuiteSwitcher current={a} />
        </div>
      ))}
    </div>
  )
}
