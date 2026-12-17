import type { Meta, StoryObj } from "@storybook/react-vite"
import { LABEL_COLORS, type LabelColor } from "../../lib/apps.ts"
import { docs } from "../../lib/story.tsx"
import readme from "./README.md?raw"
import { CatalogMarks } from "./CatalogMarks.tsx"

const LABEL_NAME: Record<LabelColor, string> = { red: "Merah", yellow: "Kuning", green: "Hijau", blue: "Biru", purple: "Ungu" }

const meta = {
  title: "Non-primitif/CatalogMarks",
  component: CatalogMarks,
  parameters: docs(readme),
  args: { rating: 4, label: "green", flag: "pick", editable: true },
  argTypes: {
    rating: { control: { type: "range", min: 0, max: 5, step: 1 } },
    label: { control: "select", options: [undefined, ...LABEL_COLORS, "#14b8a6"] },
    flag: { control: "inline-radio", options: [undefined, "pick", "reject"] }
  }
} satisfies Meta<typeof CatalogMarks>

export default meta
type Story = StoryObj<typeof meta>

/** Ubah semua props lewat panel Controls. */
export const Playground: Story = {
  // key: rating hanya dibaca saat mount.
  render: (args) => <CatalogMarks key={args.rating} {...args} />
}

/** Rating 0 sampai 5 bintang, hanya tampil. */
export const Ratings: Story = {
  name: "Rating 0 sampai 5",
  render: () => (
    <div className="cs-col">
      {[0, 1, 2, 3, 4, 5].map((r) => <CatalogMarks key={r} rating={r} />)}
    </div>
  )
}

/** Lima label warna dari token `label-*`, terpisah dari warna folder NATA. */
export const Labels: Story = {
  name: "Label warna",
  render: () => (
    <div className="cs-col">
      {LABEL_COLORS.map((l) => (
        <div key={l} className="cs-row">
          <CatalogMarks rating={3} label={l} />
          <p className="sb-caption">{`${LABEL_NAME[l]} (label-${l})`}</p>
        </div>
      ))}
    </div>
  )
}

/** Label custom (`#rrggbb`): titik berwarna itu, nama aksesibel memuat hex. Preset tidak berubah. */
export const CustomLabel: Story = {
  name: "Label custom",
  render: () => (
    <div className="cs-col">
      {(["#14b8a6", "#f97316", "#ffffff", "#000000"] as const).map((l) => (
        <div key={l} className="cs-row">
          <CatalogMarks rating={3} label={l} />
          <p className="sb-caption">{l}</p>
        </div>
      ))}
    </div>
  )
}

/** Flag selalu dengan ikon dan kata. */
export const Flags: Story = {
  name: "Dipilih dan ditolak",
  render: () => (
    <div className="cs-col">
      <CatalogMarks rating={4} label="green" flag="pick" />
      <CatalogMarks rating={1} label="red" flag="reject" />
    </div>
  )
}

/** Bisa diubah di panel info: klik bintang memberi rating, klik bintang yang sama mengosongkan. */
export const Editable: Story = {
  name: "Bisa diubah",
  args: { rating: 2, label: "blue", flag: undefined, editable: true }
}
