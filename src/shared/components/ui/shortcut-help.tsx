import { Fragment, type ReactNode } from "react"
import { useTranslation } from "react-i18next"

import { Kbd } from "@/shared/components/ui/kbd"
import { cn } from "@/shared/lib/utils"

// design-system/components/ShortcutHelp: one component, two shapes. `items` is the one-line legend under
// the canvas; `groups` is the grouped guide shown in the dialog and in Settings.

export interface Shortcut {
  /** Keys pressed together, in order: `["Shift", "1"]`. `"Mod"` shows Ctrl on Windows/Linux and ⌘ on a Mac. */
  keys: string[]
  /** End of a range: `keys` `["1"]` with `to` `["9"]` reads "1 to 9". */
  to?: string[]
  /** An alternative key for the same action: "or" after `keys`. */
  or?: string[]
  /** What the shortcut does, verb first. */
  label: string
  /** One sentence under the label; guide only. */
  description?: string
}

export interface ShortcutGroup {
  title: string
  items: Shortcut[]
}

const isMac = () => typeof navigator !== "undefined" && /Mac|iPhone|iPad/.test(navigator.platform)
const keyName = (k: string) => (k === "Mod" ? (isMac() ? "⌘" : "Ctrl") : k)

const Combo = ({ keys }: { keys: string[] }) => (
  <span className="inline-flex items-center gap-1">
    {keys.map((k, i) => (
      <Fragment key={i}>
        {i > 0 && (
          <span aria-hidden className="text-xs text-subtle">
            +
          </span>
        )}
        <Kbd>{keyName(k)}</Kbd>
      </Fragment>
    ))}
  </span>
)

const Word = ({ children }: { children: ReactNode }) => <span className="text-xs text-subtle">{children}</span>

/** All keys of one shortcut: the combination, then "to" or "or" when there is one. */
const Keys = ({ it, compact }: { it: Shortcut; compact?: boolean }) => {
  const { t } = useTranslation()
  return (
    <span className="inline-flex flex-none items-center gap-2 whitespace-nowrap">
      <Combo keys={it.keys} />
      {it.to && (
        <>
          <Word>{compact ? "–" : t("shortcutHelp.to")}</Word>
          <Combo keys={it.to} />
        </>
      )}
      {it.or && (
        <>
          <Word>{t("shortcutHelp.or")}</Word>
          <Combo keys={it.or} />
        </>
      )}
    </span>
  )
}

/**
 * Keyboard shortcuts. Pass `items` for the compact legend, or `groups` for the grouped guide.
 * @returns The legend row, or the grouped guide when `groups` is given.
 */
export const ShortcutHelp = ({
  items = [],
  groups,
  title,
  hint,
  className,
  trailing
}: {
  items?: Shortcut[]
  groups?: ShortcutGroup[]
  title?: string
  hint?: string
  className?: string
  /** Legend only: something after the last item (the hide button). */
  trailing?: ReactNode
}) => {
  const { t } = useTranslation()
  if (groups) {
    return (
      <section aria-label={title ?? t("shortcutHelp.guide")} className={cn("flex flex-col gap-6", className)}>
        {(title || hint) && (
          <header className="flex flex-col gap-1">
            {title && <h2 className="text-base font-semibold">{title}</h2>}
            {hint && <p className="text-sm text-muted-foreground">{hint}</p>}
          </header>
        )}
        <div className="grid grid-cols-1 gap-x-8 gap-y-6 sm:grid-cols-[repeat(auto-fit,minmax(18rem,1fr))]">
          {groups.map(g => (
            <section key={g.title} aria-label={g.title} className="flex min-w-0 flex-col gap-1">
              <h3 className="mb-1 border-b border-border-strong pb-2 text-[13px] font-semibold">{g.title}</h3>
              <ul className="flex flex-col">
                {g.items.map(it => (
                  <li
                    key={it.label}
                    className="flex items-center justify-between gap-4 border-b border-border py-2 last:border-b-0"
                  >
                    <span className="flex min-w-0 flex-col gap-0.5">
                      <span className="text-sm">{it.label}</span>
                      {it.description && <span className="text-xs text-muted-foreground">{it.description}</span>}
                    </span>
                    <Keys it={it} />
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      </section>
    )
  }
  return (
    <div
      data-slot="shortcut-help"
      role="group"
      aria-label={t("shortcutHelp.aria")}
      className={cn(
        "flex flex-wrap items-center gap-x-6 gap-y-1 rounded-md border border-border bg-surface px-3 py-1.5 text-[13px] text-muted-foreground",
        className
      )}
    >
      {items.map(it => (
        <span key={it.label} className="flex items-center gap-2">
          <Keys it={it} compact />
          {it.label}
        </span>
      ))}
      {trailing}
    </div>
  )
}
