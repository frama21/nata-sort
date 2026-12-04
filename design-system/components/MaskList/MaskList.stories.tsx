import type { Meta, StoryObj } from "@storybook/react-vite"
import { docs } from "../../lib/story.tsx"
import readme from "./README.md?raw"
import { MaskList } from "./MaskList.tsx"

const meta = {
  title: "Non-primitif/MaskList",
  component: MaskList,
  parameters: docs(readme),
  args: {
    masks: [
      { name: "Langit", kind: "linear", active: true },
      { name: "Wajah", kind: "subject", inverted: true },
      { name: "Sudut kiri", kind: "radial", combine: "subtract", hidden: true }
    ]
  },
  decorators: [(S) => <div style={{ width: 300 }}><S /></div>]
} satisfies Meta<typeof MaskList>

export default meta
type Story = StoryObj<typeof meta>

/** Mask pertama aktif: tab penyesuaian terbuka. */
export const Playground: Story = {}

/** Mask kuas aktif: tab Bentuk dengan setelan kuas. */
export const Brush: Story = { args: { masks: [{ name: "Kuas 1", kind: "brush", active: true }] } }

/** Komponen grup (Kurangi) aktif: hanya tab Bentuk. */
export const GroupPart: Story = {
  args: { masks: [{ name: "Langit", kind: "linear" }, { name: "Sudut kiri", kind: "radial", combine: "subtract", active: true }] }
}

export const Empty: Story = { args: { masks: [] } }
