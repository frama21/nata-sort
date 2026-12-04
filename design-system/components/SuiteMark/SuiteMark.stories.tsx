import type { Meta, StoryObj } from "@storybook/react-vite"
import { APP_IDS } from "../../lib/apps.ts"
import { docs, useSuiteApp } from "../../lib/story.tsx"
import readme from "./README.md?raw"
import { SuiteMark } from "./SuiteMark.tsx"

const meta = {
  title: "Non-primitif/SuiteMark",
  component: SuiteMark,
  parameters: docs(readme),
  args: { variant: "mark", size: 48 },
  argTypes: {
    app: { control: "inline-radio", options: APP_IDS },
    variant: { control: "inline-radio", options: ["mark", "logo"] },
    size: { control: { type: "range", min: 16, max: 96, step: 4 } }
  },
  render: function Render(args) {
    const app = useSuiteApp()
    return <SuiteMark {...args} app={args.app ?? app} />
  }
} satisfies Meta<typeof SuiteMark>

export default meta
type Story = StoryObj<typeof meta>

/** Ubah app, bentuk, dan ukuran lewat panel Controls. */
export const Playground: Story = {}

/** Simbol saja: favicon 16px, top bar 24px, sampai launcher 48px. */
export const MarkSizes: Story = {
  name: "Simbol di beberapa ukuran",
  render: function Render(args) {
    const app = useSuiteApp()
    return (
      <div className="cs-row" style={{ alignItems: "end", gap: 16 }}>
        {[16, 24, 32, 48].map((s) => (
          <div key={s} className="cs-col">
            <SuiteMark {...args} app={args.app ?? app} variant="mark" size={s} />
            <p className="sb-caption">{`${s}px`}</p>
          </div>
        ))}
      </div>
    )
  }
}

/** Simbol dengan wordmark; lebar mengikuti rasio SVG asli. */
export const LogoSizes: Story = {
  name: "Logo di beberapa ukuran",
  render: function Render(args) {
    const app = useSuiteApp()
    return (
      <div className="cs-col" style={{ gap: 16 }}>
        {[24, 32, 40].map((s) => (
          <div key={s} className="cs-col">
            <SuiteMark {...args} app={args.app ?? app} variant="logo" size={s} />
            <p className="sb-caption">{`Tinggi ${s}px`}</p>
          </div>
        ))}
      </div>
    )
  }
}

/** Ketiga app berdampingan: simbol 48px di atas logo 32px. */
export const AllApps: Story = {
  name: "Ketiga app",
  parameters: { ...docs(readme), suite: { single: true } },
  render: () => (
    <div className="cs-apps">
      {APP_IDS.map((a) => (
        <div key={a} className="cs-col">
          <SuiteMark app={a} size={48} />
          <SuiteMark app={a} variant="logo" size={32} />
        </div>
      ))}
    </div>
  )
}
