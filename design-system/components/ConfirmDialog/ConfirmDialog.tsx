import type { ReactNode } from "react"
import { Button } from "../Button/Button.tsx"
import { Dialog } from "../Dialog/Dialog.tsx"

export interface ConfirmDialogProps {
  /** Pertanyaan yang menyebut objeknya ("Hapus folder Buang?"). */
  title: string
  /** Tombol konfirmasi menyebut akibatnya dengan angka ("Hapus 36 foto"). */
  confirmLabel: string
  /** Teks tombol batal. */
  cancelLabel?: string
  /** Aksi menghapus: tombol konfirmasi berisi `danger` dengan ikon tempat sampah. */
  danger?: boolean
  /** Dipanggil saat tombol konfirmasi ditekan. */
  onConfirm?: () => void
  /** Dipanggil saat tombol batal ditekan. */
  onCancel?: () => void
  /** Penjelasan akibatnya, termasuk bila tidak bisa diurungkan. */
  children?: ReactNode
  /** Daftar perubahan yang akan diterapkan, satu baris per objek (judul 13 px, rincian 12 px `fg-muted`). */
  items?: { title: string; detail: string }[]
}

/** Dialog konfirmasi untuk aksi yang tidak bisa diurungkan. */
export function ConfirmDialog({ title, confirmLabel, cancelLabel = "Batal", danger, onConfirm, onCancel, children, items }: ConfirmDialogProps) {
  return (
    <Dialog title={title} actions={<>
      <Button variant="text" onClick={onCancel}>{cancelLabel}</Button>
      <Button variant="flat" color={danger ? "danger" : "accent"} prependIcon={danger ? "trash" : undefined} onClick={onConfirm}>{confirmLabel}</Button>
    </>}>
      <p className="cs-dialog-body">{children}</p>
      {items && items.length > 0 && (
        <ul className="cs-confirm-list">
          {items.map(it => (
            <li key={it.title + it.detail} className="cs-confirm-item">
              <span className="cs-confirm-item-title">{it.title}</span>
              <span className="cs-confirm-item-detail">{it.detail}</span>
            </li>
          ))}
        </ul>
      )}
    </Dialog>
  )
}
