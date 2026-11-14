export interface SwitchProps {
  /** Menyebut keadaan saat menyala ("Tampilkan clipping"), bukan pertanyaan. */
  label: string
  /** Menyala saat pertama tampil. */
  defaultChecked?: boolean
}

/** Sakelar untuk pengaturan yang langsung berlaku. */
export function Switch({ label, defaultChecked }: SwitchProps) {
  return (
    <label className="cs-choice">
      <input type="checkbox" role="switch" className="cs-switch" defaultChecked={defaultChecked} />
      {label}
    </label>
  )
}
