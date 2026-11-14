import type { Meta, StoryObj } from "@storybook/react-vite"
import { docs } from "../../lib/story.tsx"
import readme from "./README.md?raw"
import { Skeleton } from "./Skeleton.tsx"

const meta = {
  title: "Primitif/Skeleton",
  component: Skeleton,
  parameters: docs(readme),
  args: { width: 240, height: 12 }
} satisfies Meta<typeof Skeleton>

export default meta
type Story = StoryObj<typeof meta>

/** Ubah semua props lewat panel Controls. */
export const Playground: Story = {}

/** Kartu thumbnail: gambar dengan dua baris teks di bawahnya (nama file dan ukuran). */
export const Card: Story = {
  name: "Kartu thumbnail",
  render: () => (
    <div className="cs-col" style={{ maxWidth: 320 }}>
      <Skeleton height={96} radius={12} />
      <Skeleton width="60%" />
      <Skeleton width="40%" />
    </div>
  )
}

/** Bentuk dasar: baris teks, blok thumbnail, dan lingkaran. */
export const Shapes: Story = {
  name: "Bentuk",
  render: () => (
    <div className="cs-col" style={{ gap: 16, maxWidth: 320 }}>
      <p className="sb-caption">Baris teks</p>
      <Skeleton />
      <p className="sb-caption">Thumbnail 3:2</p>
      <Skeleton width={144} height={96} radius={8} />
      <p className="sb-caption">Lingkaran</p>
      <Skeleton width={32} height={32} radius="50%" />
    </div>
  )
}

/** Grid thumbnail yang sedang dimuat, seperti saat membuka folder. */
export const Grid: Story = {
  name: "Grid",
  render: () => (
    <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(96px, 1fr))", gap: 8, maxWidth: 420 }}>
      {Array.from({ length: 8 }, (_, i) => <Skeleton key={i} height={72} radius={8} />)}
    </div>
  )
}
