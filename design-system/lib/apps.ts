export type App = "nata" | "rona" | "kala"

export const APP_IDS: App[] = ["nata", "rona", "kala"]

export const APPS: Record<App, { name: string; job: string; url: string; intro: string }> = {
  rona: { name: "RONA", job: "Edit foto", url: "https://rona.frama.my.id", intro: "Edit foto dari folder project. File aslimu tidak diubah." },
  nata: { name: "NATA", job: "Sortir", url: "https://nata.frama.my.id", intro: "Sortir foto dan video ke folder dengan satu tombol. File aslimu tidak diubah." },
  kala: { name: "KALA", job: "Edit video", url: "https://kala.frama.my.id", intro: "Susun video dari folder project. Semua file tetap di perangkatmu." }
}

export type LabelColor = "red" | "yellow" | "green" | "blue" | "purple"
export const LABEL_COLORS: LabelColor[] = ["red", "yellow", "green", "blue", "purple"]
