import { useEffect, useState, type ReactNode } from "react"
import type { Meta, StoryObj } from "@storybook/react-vite"
import { fn, userEvent, within } from "storybook/test"
import type { HexColor } from "../../lib/color.ts"
import { docs, FolderColorPopover, LABEL_SWATCHES } from "../../lib/story.tsx"
import { SwatchPicker } from "../SwatchPicker/SwatchPicker.tsx"
import readme from "./README.md?raw"
import { ColorPicker, type ColorPickerProps } from "./ColorPicker.tsx"

/** Pemilik contoh: menyimpan warna sekarang, membuang hanya pratinjau saat Escape, dan menampilkan apa yang diterima. */
function Owner(props: ColorPickerProps) {
  const [value, setValue] = useState(props.value)
  const [committed, setCommitted] = useState(props.value)
  return (
    <div className="cs-col" style={{ width: 232 }}>
      <ColorPicker
        {...props}
        value={value}
        onChange={(h) => { setValue(h); props.onChange?.(h) }}
        onCommit={(h) => { setCommitted(h); props.onCommit(h) }}
        onCancel={() => { setValue(committed); props.onCancel?.() }}
      />
      <p className="sb-caption">{`Live ${value} · tersimpan ${committed}`}</p>
    </div>
  )
}

const meta = {
  title: "Primitif/ColorPicker",
  component: ColorPicker,
  parameters: docs(readme),
  args: { label: "Warna folder", value: "#14b8a6" as HexColor, onChange: fn(), onCommit: fn(), onCancel: fn() },
  render: (args) => <Owner {...args} />
} satisfies Meta<typeof ColorPicker>

export default meta
type Story = StoryObj<typeof meta>

/** Geser area atau hue; lepas pointer menyimpan sekali. Escape membuang pratinjau yang belum disimpan; mengembalikan ke warna awal lewat setengah kiri chip. */
export const Playground: Story = {}

/** Hex salah ("#12zz"): garis bawah `danger` dan "Hex tidak valid"; warna terakhir yang valid tidak berubah. */
export const InvalidHex: Story = {
  name: "Hex tidak valid",
  play: async ({ canvasElement }) => {
    for (const input of within(canvasElement).getAllByLabelText("Hex")) {
      await userEvent.clear(input)
      await userEvent.type(input, "#12zz")
    }
  }
}

type Win = { EyeDropper?: unknown }
let stubbed = false
const stub = () => {
  const w = window as unknown as Win
  if (w.EyeDropper) return
  w.EyeDropper = class { async open() { return { sRGBHex: "#e5533d" } } }
  stubbed = true
}
/** Pipet hanya ada di peramban yang punya `EyeDropper`; story ini memasang tiruan sementara (hasil #e5533d) bila tidak ada. */
function WithStubbedEyeDropper({ children }: { children: ReactNode }) {
  useState(stub)
  useEffect(() => { stub(); return () => { if (stubbed) { delete (window as unknown as Win).EyeDropper; stubbed = false } } }, [])
  return <>{children}</>
}

/** Tombol pipet tampil hanya bila `"EyeDropper" in window`. */
export const WithEyedropper: Story = {
  name: "Dengan pipet",
  render: (args) => <WithStubbedEyeDropper><Owner {...args} /></WithStubbedEyeDropper>
}

/** Kedua tema berdampingan: rel hue, area, dan jempol terbaca di keduanya; teks lolos 4,5:1. */
export const DarkAndLight: Story = {
  name: "Gelap dan terang",
  render: (args) => (
    <div className="cs-row" style={{ alignItems: "flex-start" }}>
      {(["dark", "light"] as const).map((t) => (
        <div key={t} data-theme={t} style={{ background: "var(--bg)", padding: "var(--space-4)", borderRadius: "var(--radius-lg)" }}>
          <Owner {...args} />
        </div>
      ))}
    </div>
  )
}

/** Pointer kasar (sentuh): target 44 px, jempol 24 px. Dipaksa lewat `data-force-coarse` supaya terlihat di desktop. */
export const Touch: Story = {
  name: "Sentuh",
  render: (args) => <div data-force-coarse><Owner {...args} /></div>
}

/** Baris label: popover menempel di sel custom, satu kartu ColorPicker di dalamnya. */
export const InLabelPopover: Story = {
  name: "Di popover label",
  parameters: { suite: { single: true } },
  render: () => (
    <div style={{ minHeight: 420, width: 300 }}>
      <SwatchPicker label="Label warna" none custom value="#14b8a6" colors={LABEL_SWATCHES} defaultOpen />
    </div>
  )
}

/** Palet folder: pemilih menggantikan grid di popover yang sama; Kembali kembali ke palet. */
export const InFolderPopover: Story = {
  name: "Di popover folder",
  parameters: { suite: { single: true } },
  render: () => (
    <div style={{ minHeight: 400, width: 300, display: "flex", justifyContent: "flex-end", alignItems: "flex-start" }}>
      <FolderColorPopover defaultValue="#14b8a6" defaultOpen />
    </div>
  )
}
