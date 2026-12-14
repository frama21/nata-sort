import type { Meta, StoryObj } from "@storybook/react-vite"
import { docs } from "../../lib/story.tsx"
import readme from "./README.md?raw"
import { Checkbox, type CheckboxTone } from "./Checkbox.tsx"

const TONES: CheckboxTone[] = ["neutral", "accent", "danger"]
const TONE_LABEL: Record<CheckboxTone, string> = { neutral: "Netral (bawaan)", accent: "Aksen app", danger: "Danger" }

const meta = {
  title: "Primitif/Checkbox",
  component: Checkbox,
  parameters: docs(readme),
  args: { label: "Tulis file XMP" },
  argTypes: { tone: { control: "inline-radio", options: TONES } }
} satisfies Meta<typeof Checkbox>

export default meta
type Story = StoryObj<typeof meta>

/** Ubah semua props lewat panel Controls. `key` memasang ulang checkbox agar `defaultChecked` baru terlihat. */
export const Playground: Story = {
  args: { defaultChecked: true, description: "Rating dan label ikut tersimpan di file .xmp agar terbaca di editor lain." },
  render: (args) => <Checkbox key={JSON.stringify(args)} {...args} />
}

/** Daftar pengaturan biasa: tanpa centang, dengan deskripsi, dan nonaktif. */
export const Settings: Story = {
  name: "Daftar pengaturan",
  render: () => (
    <div className="cs-col" style={{ gap: 16 }}>
      <Checkbox label="Sertakan subfolder" />
      <Checkbox label="Tulis file XMP" defaultChecked description="Rating dan label ikut tersimpan di file .xmp agar terbaca di editor lain." />
      <Checkbox label="Ekspor ulang foto yang sudah ada" disabled />
    </div>
  )
}

/** Tiga tone, masing-masing tercentang, tidak tercentang, dan nonaktif. Danger hanya untuk pilihan yang menghapus. */
export const Tones: Story = {
  name: "Tone dan keadaan",
  render: () => (
    <div className="cs-col" style={{ gap: 16 }}>
      {TONES.map((tone) => (
        <div key={tone} className="cs-col">
          <p className="sb-caption">{TONE_LABEL[tone]}</p>
          <Checkbox tone={tone} label={tone === "danger" ? "Hapus file asli juga" : "Pilih 24 foto untuk diekspor"} defaultChecked />
          <Checkbox tone={tone} label="Sertakan foto yang ditolak" />
          <Checkbox tone={tone} label="Tercentang, nonaktif" defaultChecked disabled />
          <Checkbox tone={tone} label="Tidak tercentang, nonaktif" disabled />
        </div>
      ))}
    </div>
  )
}

/** Deskripsi satu kalimat di bawah label, untuk pilihan yang dampaknya perlu dijelaskan. */
export const WithDescription: Story = {
  name: "Dengan deskripsi",
  render: () => (
    <div className="cs-col" style={{ gap: 16 }}>
      <Checkbox tone="accent" label="Pertahankan metadata EXIF" defaultChecked description="ISO, lensa, dan waktu potret ikut tersimpan di file ekspor." />
      <Checkbox tone="danger" label="Hapus file asli juga" defaultChecked description="Untuk pilihan yang menghapus." />
    </div>
  )
}
