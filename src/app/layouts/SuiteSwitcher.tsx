import { useTranslation } from "react-i18next"

import { WithTooltip } from "@/shared/components/ui/tooltip"
import { cn } from "@/shared/lib/utils"

// Moving between the suite's apps from the top bar (design-system/components/SuiteSwitcher). The order
// follows the workflow: sort (NATA), edit photos (RONA), edit video (KALA). Each app has its own origin,
// so folder access, IndexedDB and localStorage do not carry over: the others open in a new tab and the
// user picks the same project folder there. Shared ratings and labels travel in `.creative-suite.json`.

const APPS = [
  { id: "nata", name: "NATA", href: "https://nata.frama.my.id" },
  { id: "rona", name: "RONA", href: "https://rona.frama.my.id" },
  { id: "kala", name: "KALA", href: "https://kala.frama.my.id" }
] as const

const CURRENT = "nata"

const LINK =
  "inline-flex h-7 items-center rounded-md px-2.5 text-[13px] font-medium text-muted-foreground outline-none transition-colors duration-(--dur-fast) ease-(--ease) hover:text-foreground pointer-coarse:h-9"

/**
 * Links to the other suite apps. Hidden on phones, where the top bar has no room.
 * @returns The switcher, with the current app marked.
 */
export const SuiteSwitcher = () => {
  const { t } = useTranslation()
  return (
    <nav
      aria-label={t("suite.aria")}
      className="hidden items-center rounded-md border border-border bg-surface p-0.5 md:flex"
    >
      {APPS.map(app =>
        app.id === CURRENT ? (
          <a key={app.id} href="/" aria-current="page" className={cn(LINK, "bg-surface-hover text-foreground")}>
            {app.name}
          </a>
        ) : (
          <WithTooltip key={app.id} label={t("suite.open", { name: app.name })}>
            <a
              href={app.href}
              target="_blank"
              rel="noopener"
              aria-label={t("suite.openAria", { name: app.name })}
              className={LINK}
            >
              {app.name}
            </a>
          </WithTooltip>
        )
      )}
    </nav>
  )
}
