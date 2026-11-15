import type { ReactNode } from "react"
import { Icon, type IconName } from "./icons.tsx"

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

/** Ikon penanda di dalam kotak; `loading` menggantikannya dengan spinner. */
export function InnerIcon({ name, loading }: { name?: IconName; loading?: boolean }) {
  if (!name && !loading) return null
  return <span className="cs-input-icon" aria-hidden="true">{loading ? <span className="cs-spinner" /> : <Icon name={name!} />}</span>
}

/** Ikon penanda di luar kotak, sebelum (`prepend`) dan sesudah (`append`) kontrol, sejajar dengan kotak. Tanpa ikon, kontrol dikembalikan apa adanya. */
export function OuterIcons({ prepend, append, children }: { prepend?: IconName; append?: IconName; children: ReactNode }) {
  if (!prepend && !append) return <>{children}</>
  return (
    <div className="cs-input-row">
      {prepend && <span className="cs-input-outer" aria-hidden="true"><Icon name={prepend} /></span>}
      {children}
      {append && <span className="cs-input-outer" aria-hidden="true"><Icon name={append} /></span>}
    </div>
  )
}
