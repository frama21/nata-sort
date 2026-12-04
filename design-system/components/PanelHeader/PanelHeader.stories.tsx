import type { Meta, StoryObj } from "@storybook/react-vite"
import { docs } from "../../lib/story.tsx"
import readme from "./README.md?raw"
import { Button } from "../Button/Button.tsx"
import { PanelHeader } from "./PanelHeader.tsx"

const meta = {
  title: "Non-primitif/PanelHeader",
  component: PanelHeader,
  parameters: docs(readme),
  args: { title: "HSL", back: "Back to adjustments", start: <Button variant="text" size="small" aria-label="Reset HSL">Reset</Button> },
  decorators: [(S) => <div style={{ width: 360 }}><S /></div>]
} satisfies Meta<typeof PanelHeader>

export default meta
type Story = StoryObj<typeof meta>

/** Sub-halaman: Reset | judul | Kembali. */
export const Subpage: Story = {}

/** Sheet HP menempel: aksi kiri, judul, centang tutup. */
export const Sheet: Story = { args: { title: "Background", back: undefined, done: true, start: <Button variant="text" size="small" prependIcon="image">Apply to all</Button> } }
