import type { Meta, StoryObj } from "@storybook/react-vite"
import { docs } from "../../lib/story.tsx"
import { Button } from "../Button/Button.tsx"
import readme from "./README.md?raw"
import { Tooltip, type TooltipSide } from "./Tooltip.tsx"

const SIDES: TooltipSide[] = ["top", "right", "bottom", "left"]
const SIDE_TEXT: Record<TooltipSide, string> = { top: "Atas", right: "Kanan", bottom: "Bawah", left: "Kiri" }

const meta = {
  title: "Primitif/Tooltip",
  component: Tooltip,
  parameters: docs(readme),
  args: { text: "Urungkan", kbd: "Ctrl Z", side: "top" },
  argTypes: {
    side: { control: "inline-radio", options: SIDES },
    children: { control: false }
  }
} satisfies Meta<typeof Tooltip>

export default meta
type Story = StoryObj<typeof meta>

/** Ubah semua props lewat panel Controls. Arahkan kursor (jeda 300ms) atau tekan Tab (langsung); Escape menutup. */
export const Playground: Story = {
  render: (args) => (
    <div style={{ padding: "48px 96px" }}>
      <Tooltip key={String(args.open)} {...args}>
        <Button variant="text" size="small" icon="undo" label="Urungkan" />
      </Tooltip>
    </div>
  )
}

/** Empat sisi, terbuka permanen. Bila sisi yang diminta tidak muat, tooltip pindah ke sisi seberang. */
export const Sides: Story = {
  name: "Empat sisi",
  render: (args) => (
    <div style={{ display: "grid", gridTemplateColumns: "repeat(2, max-content)", gap: "72px 120px", padding: "40px 96px", justifyContent: "center" }}>
      {SIDES.map((s) => (
        <Tooltip key={s} {...args} kbd={undefined} text={SIDE_TEXT[s]} side={s} open>
          <Button>{s}</Button>
        </Tooltip>
      ))}
    </div>
  )
}

/** Toolbar ikon: selalu sertakan pintasan bila ada. Pindah antar tombol dalam 300ms dan tooltip berikutnya muncul instan. */
export const WithShortcut: Story = {
  name: "Dengan pintasan",
  render: () => (
    <div className="cs-col" style={{ paddingTop: 40 }}>
      <div className="cs-row" style={{ gap: 4 }}>
        <Tooltip text="Urungkan" kbd="Ctrl Z"><Button variant="text" size="small" icon="undo" label="Urungkan" /></Tooltip>
        <Tooltip text="Cari foto" kbd="Ctrl F"><Button variant="text" size="small" icon="search" label="Cari foto" /></Tooltip>
        <Tooltip text="Pengaturan"><Button variant="text" size="small" icon="settings" label="Pengaturan" /></Tooltip>
      </div>
      <p className="sb-caption">Arahkan kursor atau tekan Tab.</p>
    </div>
  )
}

/** Pemicu di tepi kiri layar atau panel pemotong: tooltip digeser agar tetap 8px dari tepi batas, ekor tetap menunjuk tengah pemicu. */
export const EdgeShift: Story = {
  name: "Geser di tepi layar",
  parameters: { suite: { single: true } },
  render: () => (
    <div className="cs-col" style={{ paddingTop: 40, marginLeft: -16, alignItems: "flex-start" }}>
      <Tooltip text="Bandingkan sebelum dan sesudah edit" kbd="Y" open>
        <Button variant="text" size="small" icon="image" label="Bandingkan" />
      </Tooltip>
      <p className="sb-caption">Tooltip tidak terpotong walau pemicunya mepet ke kiri.</p>
    </div>
  )
}

/** Tanpa `children`: gelembung saja, untuk dokumentasi atau gambar spesifikasi. */
export const Bubble: Story = {
  name: "Gelembung statis",
  args: { text: "Pindahkan ke Ceremony", kbd: "3" }
}
