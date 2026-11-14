import type { Meta, StoryObj } from "@storybook/react-vite"
import { fn } from "storybook/test"
import { ICON_NAMES } from "../../lib/icons.tsx"
import { docs } from "../../lib/story.tsx"
import readme from "./README.md?raw"
import { Button, type ButtonColor, type ButtonSize, type ButtonVariant } from "./Button.tsx"

const VARIANTS: ButtonVariant[] = ["elevated", "flat", "tonal", "outlined", "text", "plain"]
const COLORS: ButtonColor[] = ["accent", "neutral", "danger"]
const SIZES: ButtonSize[] = ["small", "regular", "large"]
const title = (s: string) => s[0].toUpperCase() + s.slice(1)

const meta = {
  title: "Primitif/Button",
  component: Button,
  parameters: docs(readme),
  args: { children: "Ekspor", onClick: fn() },
  argTypes: {
    variant: { control: "inline-radio", options: VARIANTS },
    color: { control: "inline-radio", options: COLORS },
    size: { control: "inline-radio", options: SIZES },
    icon: { control: "select", options: [undefined, ...ICON_NAMES] },
    prependIcon: { control: "select", options: [undefined, ...ICON_NAMES] },
    appendIcon: { control: "select", options: [undefined, ...ICON_NAMES] }
  }
} satisfies Meta<typeof Button>

export default meta
type Story = StoryObj<typeof meta>

/** Ubah semua props lewat panel Controls. */
export const Playground: Story = {
  args: { variant: "flat", color: "accent", prependIcon: "download" }
}

/** Enam varian × tiga warna. */
export const VariantsAndColors: Story = {
  name: "Varian dan warna",
  render: (args) => (
    <div className="cs-col" style={{ gap: 16 }}>
      {COLORS.map((color) => (
        <div key={color} className="cs-col">
          <p className="sb-caption">{title(color)}</p>
          <div className="cs-row">
            {VARIANTS.map((v) => (
              <Button key={v} {...args} variant={v} color={color} prependIcon={color === "danger" ? "trash" : undefined}>
                {color === "danger" ? "Hapus" : title(v)}
              </Button>
            ))}
          </div>
        </div>
      ))}
    </div>
  )
}

/** small 32px, regular 40px, large 48px; padding kiri-kanan 12/16/24px. */
export const Sizes: Story = {
  name: "Ukuran",
  render: (args) => (
    <div className="cs-col" style={{ gap: 16 }}>
      {(["flat", "outlined", "text"] as const).map((v) => (
        <div key={v} className="cs-row">
          {SIZES.map((s) => (
            <Button key={s} {...args} size={s} variant={v} color={v === "flat" ? "accent" : "neutral"} prependIcon="download">{`Ekspor (${s})`}</Button>
          ))}
        </div>
      ))}
    </div>
  )
}

/** Ikon bulat: lebar sama dengan tinggi, `label` wajib. */
export const IconOnly: Story = {
  name: "Ikon bulat",
  render: (args) => (
    <div className="cs-col" style={{ gap: 16 }}>
      {SIZES.map((s) => (
        <div key={s} className="cs-row">
          {VARIANTS.map((v) => (
            <Button key={v} {...args} size={s} variant={v} color={v === "flat" || v === "elevated" ? "accent" : "neutral"} icon="plus" label={`Tambah folder (${v}, ${s})`} />
          ))}
        </div>
      ))}
    </div>
  )
}

/** Ikon kiri untuk aksi, ikon kanan untuk arah atau menu. */
export const PrependAppend: Story = {
  name: "Prepend dan append",
  render: (args) => (
    <div className="cs-row">
      <Button {...args} prependIcon="folder">Buka folder</Button>
      <Button {...args} variant="tonal" color="accent" appendIcon="chevron">Ekspor</Button>
      <Button {...args} variant="flat" color="accent" prependIcon="download" appendIcon="chevron">Ekspor 24 foto</Button>
    </div>
  )
}

/** Lebar tombol tetap selama memuat, spinner memakai warna teks tombol. */
export const Loading: Story = {
  name: "Loader",
  render: (args) => (
    <div className="cs-row">
      {VARIANTS.map((v) => (
        <Button key={v} {...args} variant={v} color="accent" loading>Ekspor 24 foto</Button>
      ))}
    </div>
  )
}

export const Disabled: Story = {
  name: "Nonaktif",
  render: (args) => (
    <div className="cs-row">
      {VARIANTS.map((v) => (
        <Button key={v} {...args} variant={v} color="accent" disabled>{title(v)}</Button>
      ))}
    </div>
  )
}

/** Selebar wadah: aksi utama di sheet, dialog di HP, Launcher. */
export const Block: Story = {
  render: (args) => (
    <div className="cs-col">
      <Button {...args} block size="large" variant="flat" color="accent" prependIcon="folder">Buka folder</Button>
      <Button {...args} block variant="outlined">Pilih file lain</Button>
    </div>
  )
}

/** Panel kerja padat (Develop RONA, inspector KALA): semua kontrol small. */
export const DensePanel: Story = {
  name: "Kepadatan panel",
  render: (args) => (
    <div className="cs-row" style={{ gap: 4 }}>
      <Button {...args} size="small" variant="text" icon="undo" label="Urungkan" />
      <Button {...args} size="small" variant="text" icon="search" label="Cari" />
      <Button {...args} size="small" variant="tonal" color="accent">Auto</Button>
      <Button {...args} size="small">Reset</Button>
    </div>
  )
}
