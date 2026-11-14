import type { ButtonHTMLAttributes, ReactNode } from "react"
import { Icon, type IconName } from "../../lib/icons.tsx"
import { cx } from "../../lib/utils.ts"

export type ButtonVariant = "elevated" | "flat" | "tonal" | "outlined" | "text" | "plain"
export type ButtonColor = "neutral" | "accent" | "danger"
export type ButtonSize = "small" | "regular" | "large"

export interface ButtonProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, "color"> {
  /** Bentuk tombol. `flat` + `accent` untuk satu aksi utama per layar. */
  variant?: ButtonVariant
  /** Warna: `accent` mengikuti app, `danger` hanya untuk menghapus file atau folder. */
  color?: ButtonColor
  /** small 32px, regular 40px, large 48px. Di pointer kasar minimal 44px. */
  size?: ButtonSize
  /** Ikon saja, tombol bulat. Wajib disertai `label`. */
  icon?: IconName
  /** Nama aksi untuk tombol ikon: jadi `aria-label` dan tooltip. */
  label?: string
  /** Ikon di kiri teks (ikon aksi: unduh, folder, tempat sampah). */
  prependIcon?: IconName
  /** Ikon di kanan teks (hanya penunjuk arah atau menu, mis. chevron). */
  appendIcon?: IconName
  /** Selebar wadah. */
  block?: boolean
  /** Spinner di tengah, isi disembunyikan tapi lebar tetap; tombol nonaktif dan `aria-busy`. */
  loading?: boolean
  children?: ReactNode
}

export function Button({
  variant = "outlined", color = "neutral", size = "regular", icon, label, prependIcon, appendIcon,
  block, loading, disabled, className, children, type = "button", ...rest
}: ButtonProps) {
  const iconSize = size === "large" ? "lg" : "md"
  return (
    <button
      {...rest}
      type={type}
      className={cx("cs-btn", `cs-btn-${variant}`, `cs-btn-${color}`, size !== "regular" && `cs-btn-${size}`, block && "cs-btn-block", icon && "cs-btn-icon", className)}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      aria-label={icon ? label : rest["aria-label"]}
      title={icon ? label : rest.title}
    >
      <span className="cs-btn-content">
        {icon ? <Icon name={icon} size={iconSize} /> : <>
          {prependIcon && <Icon name={prependIcon} size={iconSize} />}
          {children}
          {appendIcon && <Icon name={appendIcon} size={iconSize} />}
        </>}
      </span>
      {loading && <span className="cs-spinner" aria-hidden="true" />}
    </button>
  )
}
