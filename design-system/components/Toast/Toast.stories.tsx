import { useRef, useState } from "react"
import type { Meta, StoryObj } from "@storybook/react-vite"
import { fn } from "storybook/test"
import { docs } from "../../lib/story.tsx"
import { Button } from "../Button/Button.tsx"
import readme from "./README.md?raw"
import { Toast, type ToastTone } from "./Toast.tsx"

const TONES: ToastTone[] = ["info", "success", "warning", "danger", "progress"]

const meta = {
  title: "Primitif/Toast",
  component: Toast,
  parameters: docs(readme),
  args: { tone: "success", action: "Urungkan", children: "12 foto dipindahkan ke Ceremony", onAction: fn() },
  argTypes: {
    tone: { control: "inline-radio", options: TONES }
  }
} satisfies Meta<typeof Toast>

export default meta
type Story = StoryObj<typeof meta>

/** Ubah semua props lewat panel Controls. `open: false` menampilkan keadaan keluar (transparan). */
export const Playground: Story = {}

/** Lima nada: info, success, warning, danger, dan progress (spinner untuk proses yang masih berjalan). */
export const Tones: Story = {
  name: "Semua nada",
  render: (args) => (
    <div className="cs-col">
      <Toast {...args} tone="info" action={undefined}>Folder Ceremony sudah dipindai ulang</Toast>
      <Toast {...args} tone="success">12 foto dipindahkan ke Ceremony</Toast>
      <Toast {...args} tone="warning" action={undefined}>3 file dilewati karena formatnya tidak didukung</Toast>
      <Toast {...args} tone="danger" action="Coba lagi">Gagal menyimpan. Folder tidak bisa ditulis.</Toast>
      <Toast {...args} tone="progress" action={undefined}>Mengekspor 8 dari 24 foto</Toast>
    </div>
  )
}

/** Aksi yang bisa dibatalkan selalu menawarkan "Urungkan"; kabar biasa tanpa tombol. */
export const WithAndWithoutAction: Story = {
  name: "Dengan dan tanpa aksi",
  render: (args) => (
    <div className="cs-col">
      <Toast {...args}>Rating 5 diberikan ke 6 foto</Toast>
      <Toast {...args} action={undefined}>Ekspor selesai: 24 foto di folder Hasil</Toast>
    </div>
  )
}

/** Demo: maksimal 3 toast, masuk dan keluar lewat bawah dengan transition, hilang sendiri setelah 4 detik. */
const POSITIONS = ["top-left", "top-center", "top-right", "bottom-left", "bottom-center", "bottom-right"] as const
type Position = (typeof POSITIONS)[number]

function ToastDemo() {
  const [position, setPosition] = useState<Position>("bottom-right")
  const [list, setList] = useState<Array<{ id: number; open: boolean; text: string }>>([])
  const n = useRef(0)
  function hide(id: number) {
    setList((l) => l.map((t) => (t.id === id ? { ...t, open: false } : t)))
    // Lepas dari daftar setelah transisi keluar selesai.
    setTimeout(() => setList((l) => l.filter((t) => t.id !== id)), 320)
  }
  function add() {
    n.current += 1
    const id = n.current
    setList((l) => [...l, { id, open: true, text: `${4 + (id % 9)} foto dipindahkan ke Ceremony` }].slice(-3))
    setTimeout(() => hide(id), 4000)
  }
  return (
    <div className="cs-stagebox">
      <div style={{ padding: 16, display: "flex", gap: 8, flexWrap: "wrap" }}>
        <Button variant="flat" color="accent" onClick={add}>Pindahkan foto</Button>
        <select aria-label="Posisi toast" value={position} onChange={(e) => setPosition(e.target.value as Position)} style={{ font: "inherit", height: 40, padding: "0 12px", borderRadius: 8, border: "1px solid var(--border-strong)", background: "var(--surface-2)", color: "var(--fg)" }}>
          {POSITIONS.map((p) => <option key={p} value={p}>{p}</option>)}
        </select>
      </div>
      <div className="cs-toasts" data-position={position}>
        {list.map((t) => <Toast key={t.id} tone="success" open={t.open} action="Urungkan" onAction={() => hide(t.id)}>{t.text}</Toast>)}
      </div>
    </div>
  )
}

/** Tekan tombol berkali-kali: toast bertumpuk, maksimal 3. Pilih posisi lewat daftar di sebelah tombol. */
export const Interactive: Story = {
  name: "Demo interaktif",
  render: () => <ToastDemo />
}

/** Enam posisi. Atas masuk dan keluar lewat atas, bawah lewat bawah. Tengah selebar isinya, maksimal 420px dan tidak melewati jarak tepi 16px. Desktop: kanan bawah; HP: bawah tengah. */
export const Positions: Story = {
  name: "Posisi",
  parameters: { suite: { single: true } },
  render: (args) => (
    <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(300px, 1fr))", gap: 16 }}>
      {POSITIONS.map((p) => (
        <div key={p}>
          <p className="sb-caption" style={{ margin: "0 0 8px" }}>{p}</p>
          <div className="cs-stagebox">
            <div className="cs-toasts" data-position={p}>
              <Toast {...args}>Foto dipindahkan ke Ceremony</Toast>
            </div>
          </div>
        </div>
      ))}
    </div>
  )
}
