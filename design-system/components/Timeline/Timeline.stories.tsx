import type { Meta, StoryObj } from "@storybook/react-vite"
import { docs } from "../../lib/story.tsx"
import readme from "./README.md?raw"
import { Timeline } from "./Timeline.tsx"

const meta = {
  title: "Non-primitif/Timeline",
  component: Timeline,
  parameters: docs(readme),
  args: {
    seconds: 10,
    playhead: 3.2,
    tracks: [
      { name: "Video 1", kind: "video", clips: [{ start: 0, length: 4.5, label: "pantai.mp4", selected: true }, { start: 4.5, length: 3, label: "senja.mp4" }] },
      { name: "Teks", kind: "text", clips: [{ start: 1, length: 2.5, label: "Judul pembuka" }] },
      { name: "Audio 1", kind: "audio", clips: [{ start: 0, length: 9, label: "musik-latar.mp3" }] }
    ]
  },
  render: (args) => <div style={{ maxWidth: 1100 }}><Timeline {...args} /></div>
} satisfies Meta<typeof Timeline>

export default meta
type Story = StoryObj<typeof meta>

/** Klip pertama terpilih, playhead di 0:03. */
export const Playground: Story = {}

/** Proyek baru: lajur kosong dengan target seret dan petunjuk. */
export const Empty: Story = {
  args: { playhead: 0, tracks: [{ name: "Video 1", kind: "video", clips: [] }, { name: "Audio 1", kind: "audio", clips: [] }] }
}
