import type { Meta, StoryObj } from "@storybook/react-vite"
import { docs } from "../../lib/story.tsx"
import readme from "./README.md?raw"
import { MetadataPanel } from "./MetadataPanel.tsx"

const meta = {
  title: "Non-primitif/MetadataPanel",
  component: MetadataPanel,
  parameters: docs(readme)
} satisfies Meta<typeof MetadataPanel>

export default meta
type Story = StoryObj<typeof meta>

/** Foto RAW di RONA dan NATA: kelompok File dan Kamera bawaan. Ubah `groups` lewat panel Controls. */
export const Playground: Story = {}

/** Klip video di KALA. */
export const Video: Story = {
  name: "Klip video",
  args: {
    groups: [
      { title: "File", rows: [["Nama", "C0042.MP4"], ["Ukuran", "1,8 GB"], ["Folder", "Resepsi"]] },
      { title: "Video", rows: [["Durasi", "00.03.12"], ["Resolusi", "3840 × 2160"], ["Frame rate", "25 fps"], ["Codec", "H.265 10-bit"]] }
    ]
  }
}

/** Data kamera tidak ada (hasil tangkapan layar): ditulis "Tidak ada", bukan tanda strip. */
export const MissingValues: Story = {
  name: "Nilai kosong",
  args: {
    groups: [
      { title: "File", rows: [["Nama", "Screenshot 2026-11-14.png"], ["Ukuran", "1,2 MB"], ["Folder", "Referensi"]] },
      { title: "Kamera", rows: [["Kamera", "Tidak ada"], ["Lensa", "Tidak ada"], ["Eksposur", "Tidak ada"], ["Diambil", "14 Nov 2026, 09.05"]] }
    ]
  }
}
