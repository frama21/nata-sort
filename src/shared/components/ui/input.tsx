import * as React from "react"
import { CircleAlert } from "lucide-react"

import { Spinner } from "@/shared/components/ui/spinner"
import { cn } from "@/shared/lib/utils"

// A single-line text field with a label, a hint, an error, icons and a loading state
// (design-system/components/Input). The border, focus ring and error colour belong to the whole box, not
// to the <input> inside it. Icons only mark the kind of field; anything pressable is a Button next to it.

interface InputProps extends Omit<React.ComponentProps<"input">, "prefix"> {
  /** Label above the field, always visible. */
  label?: string
  /** A short hint under the field. */
  hint?: string
  /** What is wrong and how to fix it; replaces the hint and marks the field invalid. */
  error?: string
  /** A marker outside the box, before the field. */
  prependIcon?: React.ReactNode
  /** A marker inside the box, left of the text (a folder for a folder name). */
  prependInnerIcon?: React.ReactNode
  /** A marker inside the box, right of the text; replaced by a spinner while `loading`. */
  appendInnerIcon?: React.ReactNode
  /** A marker outside the box, after the field. */
  appendIcon?: React.ReactNode
  /** A process is running: a spinner at the right inside the box, and `aria-busy`. Typing still works. */
  loading?: boolean
}

const Marker = ({ children, className }: { children: React.ReactNode; className?: string }) => (
  <span
    aria-hidden
    className={cn("inline-flex flex-none items-center text-muted-foreground [&_svg]:size-4", className)}
  >
    {children}
  </span>
)

// The text field: the input attributes plus `label`, `hint`, `error`, the four icons and `loading`.
function Input({
  label,
  hint,
  error,
  id,
  className,
  prependIcon,
  prependInnerIcon,
  appendInnerIcon,
  appendIcon,
  loading,
  disabled,
  type,
  ...props
}: Readonly<InputProps>) {
  const autoId = React.useId()
  const inputId = id ?? autoId
  const messageId = `${inputId}-msg`

  return (
    <div className="flex min-w-0 flex-col gap-1">
      {label && (
        <label htmlFor={inputId} className="text-sm font-medium">
          {label}
        </label>
      )}
      <div className="flex items-center gap-2">
        {prependIcon && <Marker className="h-(--control)">{prependIcon}</Marker>}
        <div
          data-slot="input-box"
          data-invalid={error ? "true" : undefined}
          className={cn(
            "flex h-(--control) min-w-0 flex-1 items-center gap-2 rounded-md border border-border-strong bg-surface-raised px-3 pointer-coarse:h-11",
            "focus-within:shadow-[0_0_0_2px_var(--focus-inner),0_0_0_4px_var(--focus-outer)] data-[invalid=true]:border-destructive",
            disabled && "cursor-not-allowed opacity-50"
          )}
        >
          {prependInnerIcon && <Marker>{prependInnerIcon}</Marker>}
          <input
            id={inputId}
            type={type}
            data-slot="input"
            disabled={disabled}
            aria-invalid={error ? true : undefined}
            aria-busy={loading ? true : undefined}
            aria-describedby={error || hint ? messageId : undefined}
            className={cn(
              "h-full min-w-0 flex-1 border-0 bg-transparent p-0 text-sm outline-none focus-visible:shadow-none placeholder:text-muted-foreground disabled:cursor-not-allowed pointer-coarse:text-base",
              className
            )}
            {...props}
          />
          {loading ? (
            <Marker>
              <Spinner />
            </Marker>
          ) : (
            appendInnerIcon && <Marker>{appendInnerIcon}</Marker>
          )}
        </div>
        {appendIcon && <Marker className="h-(--control)">{appendIcon}</Marker>}
      </div>
      {error ? (
        <span id={messageId} role="alert" className="flex items-start gap-1 text-xs text-destructive">
          <CircleAlert aria-hidden className="mt-px size-3.5 shrink-0" />
          {error}
        </span>
      ) : (
        hint && (
          <span id={messageId} className="text-xs text-muted-foreground">
            {hint}
          </span>
        )
      )}
    </div>
  )
}

export { Input }
