import type { Meta, StoryObj } from "@storybook/react-vite"
import { docs } from "../../lib/story.tsx"
import readme from "./README.md?raw"
import { AdjustRow } from "./AdjustRow.tsx"
import { Slider } from "../Slider/Slider.tsx"
import { PanelBar } from "../PanelHeader/PanelHeader.tsx"
import { Button } from "../Button/Button.tsx"

const meta = {
  title: "Non-primitif/AdjustRow",
  component: AdjustRow,
  parameters: docs(readme),
  args: {
    label: "Adjustments",
    items: [
      { icon: "settings", label: "Presets" }, { icon: "sun", label: "Brightness", changed: true }, { icon: "sun", label: "Exposure", active: true, changed: true },
      { icon: "compare", label: "Contrast" }, { icon: "circle", label: "Saturation" }, { icon: "circle", label: "Vibrance" }, { icon: "image", label: "HSL" }
    ]
  },
  decorators: [(S) => <div style={{ width: 360 }}><S /></div>]
} satisfies Meta<typeof AdjustRow>

export default meta
type Story = StoryObj<typeof meta>

export const Playground: Story = {}

/** Susunan lengkap: item, slider item aktif, bar aksi. */
export const WithSliderAndBar: Story = {
  decorators: [(S) => (
    <div style={{ width: 360, display: "grid", gap: 12 }}>
      <S />
      <Slider label="Exposure" defaultValue={12} />
      <PanelBar>
        <Button variant="outlined" aria-label="Reset adjustments">Reset</Button>
        <Button variant="tonal" icon="eye" label="Hold to compare" />
        <Button variant="text" prependIcon="image">Apply to all</Button>
      </PanelBar>
    </div>
  )]
}
