import type { Meta, StoryObj } from "@storybook/react-vite"
import { docs } from "../../lib/story.tsx"
import readme from "./README.md?raw"
import { Spinner } from "./Spinner.tsx"

const meta = {
  title: "Primitif/Spinner",
  component: Spinner,
  parameters: docs(readme),
  args: { label: "Membaca folder" }
} satisfies Meta<typeof Spinner>

export default meta
type Story = StoryObj<typeof meta>

/** Ubah semua props lewat panel Controls. */
export const Playground: Story = {}

/** Dengan teks proses; dipakai saat durasi tidak diketahui. */
export const WithLabel: Story = {
  name: "Dengan label",
  args: { label: "Membuat thumbnail" }
}

/** Tanpa teks, bila konteks sudah jelas (mis. di dalam tombol atau panel kecil). */
export const WithoutLabel: Story = {
  name: "Tanpa label",
  args: { label: undefined }
}
