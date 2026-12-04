import type { Meta, StoryObj } from "@storybook/react-vite"
import { docs } from "../../lib/story.tsx"
import { Button } from "../Button/Button.tsx"
import { Slider } from "../Slider/Slider.tsx"
import readme from "./README.md?raw"
import { AccordionSection } from "./Accordion.tsx"

const meta = {
  title: "Non-primitif/Accordion",
  component: AccordionSection,
  parameters: docs(readme),
  args: { title: "Cahaya", defaultOpen: true },
  render: (args) => <div className="cs-panel-demo"><AccordionSection {...args} /></div>
} satisfies Meta<typeof AccordionSection>

export default meta
type Story = StoryObj<typeof meta>

/** Panel edit: bagian terbuka berisi slider penyesuaian, bagian tertutup dengan ringkasan. */
export const EditPanel: Story = {
  name: "Panel edit",
  render: () => (
    <div className="cs-panel-demo">
      <AccordionSection title="Cahaya" defaultOpen actions={<Button variant="text" size="small" icon="undo" label="Atur ulang Cahaya" />}>
        <Slider label="Eksposur" min={-5} max={5} defaultValue={0} />
        <Slider label="Kontras" defaultValue={12} />
        <Slider label="Sorotan" defaultValue={-30} />
      </AccordionSection>
      <AccordionSection title="Warna" summary="Diubah" />
      <AccordionSection title="Rasio" summary="9:16" />
    </div>
  )
}
