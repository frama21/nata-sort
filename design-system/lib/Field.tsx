import type { ReactNode } from "react"
import { Icon } from "./icons.tsx"

export interface FieldProps {
  id: string
  label?: string
  hint?: string
  error?: string
  children: ReactNode
}

/** Pembungkus label + kontrol + hint/error. Dipakai Input, NumberField, Select. Pesan diberi id `<id>-msg`. */
export function Field({ id, label, hint, error, children }: FieldProps) {
  return (
    <div className="cs-field">
      {label && <label className="cs-label" htmlFor={id}>{label}</label>}
      {children}
      {error ? (
        <span className="cs-hint cs-hint-error" id={`${id}-msg`}><Icon name="alert" />{error}</span>
      ) : hint ? (
        <span className="cs-hint" id={`${id}-msg`}>{hint}</span>
      ) : null}
    </div>
  )
}
