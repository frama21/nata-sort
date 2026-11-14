import type { Meta, StoryObj } from "@storybook/react-vite"
import { fn } from "storybook/test"
import { docs } from "../../lib/story.tsx"
import readme from "./README.md?raw"
import { Input } from "./Input.tsx"

const meta = {
  title: "Primitif/Input",
  component: Input,
  parameters: docs(readme),
  args: { label: "Nama folder", placeholder: "Misalnya Ceremony", onChange: fn() }
} satisfies Meta<typeof Input>

export default meta
type Story = StoryObj<typeof meta>

/** Ubah semua props lewat panel Controls. */
export const Playground: Story = {
  args: { hint: "Folder dibuat di dalam folder project." }
}

/** Label dan placeholder saja. Placeholder hanya contoh, bukan pengganti label. */
export const Default: Story = {
  name: "Bawaan"
}

/** Petunjuk singkat di bawah field, terhubung lewat `aria-describedby`. */
export const WithHint: Story = {
  name: "Dengan hint",
  args: { hint: "Folder dibuat di dalam folder project." }
}

/** Error menyebut apa yang salah dan cara memperbaikinya, tanpa minta maaf. */
export const WithError: Story = {
  name: "Error",
  args: { defaultValue: "Ceremony", error: "Folder Ceremony sudah ada. Pakai nama lain." }
}

/** Nonaktif, mis. saat folder project sedang dibaca. */
export const Disabled: Story = {
  name: "Nonaktif",
  args: { defaultValue: "Reception", disabled: true, hint: "Tunggu sampai folder selesai dibaca." }
}
