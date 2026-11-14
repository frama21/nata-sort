import type { ReactNode } from "react"
import { useTranslation } from "react-i18next"

import { Switch } from "@/shared/components/ui/switch"
import { useShortcutHints } from "@/shared/stores/shortcut-hints.store"
import { cn } from "@/shared/lib/utils"
import { useTheme } from "../../providers"
import type { Accent } from "../../providers/ThemeProvider"

interface Option<T extends string> {
  value: T
  label: string
}

// Language names are shown in their own language so they stay recognizable after a wrong switch.
const LANGUAGES: Option<"en" | "id">[] = [
  { value: "en", label: "English" },
  { value: "id", label: "Bahasa Indonesia" }
]

const Segmented = <T extends string>({
  label,
  value,
  options,
  onChange
}: {
  label: string
  value: T
  options: Option<T>[]
  onChange: (value: T) => void
}) => (
  <div
    role="radiogroup"
    aria-label={label}
    className="inline-flex rounded-md border border-border bg-surface p-0.5"
  >
    {options.map(o => (
      <button
        key={o.value}
        type="button"
        role="radio"
        aria-checked={o.value === value}
        onClick={() => onChange(o.value)}
        className={cn(
          "rounded-md px-3 py-1 text-[13px] font-medium whitespace-nowrap text-muted-foreground transition-[color,background-color] duration-(--dur-fast) ease-(--ease) hover:text-foreground pointer-coarse:py-2",
          o.value === value && "bg-surface-hover text-foreground"
        )}
      >
        {o.label}
      </button>
    ))}
  </div>
)

// The accent is one of the three suite logo colours; each swatch shows that logo colour itself.
const ACCENTS: { value: Accent; swatch: string; labelKey: string }[] = [
  { value: "nata", swatch: "bg-(--nata-accent)", labelKey: "settings.accentNata" },
  { value: "rona", swatch: "bg-(--rona-accent)", labelKey: "settings.accentRona" },
  { value: "kala", swatch: "bg-(--kala-accent)", labelKey: "settings.accentKala" }
]

const AccentPicker = ({
  label,
  value,
  onChange
}: {
  label: string
  value: Accent
  onChange: (value: Accent) => void
}) => {
  const { t } = useTranslation()
  return (
    <div
      role="radiogroup"
      aria-label={label}
      className="inline-flex rounded-md border border-border bg-surface p-0.5"
    >
      {ACCENTS.map(a => (
        <button
          key={a.value}
          type="button"
          role="radio"
          aria-checked={a.value === value}
          onClick={() => onChange(a.value)}
          className={cn(
            "inline-flex items-center gap-2 rounded-md px-3 py-1 text-[13px] font-medium whitespace-nowrap text-muted-foreground transition-[color,background-color] duration-(--dur-fast) ease-(--ease) hover:text-foreground pointer-coarse:py-2",
            a.value === value && "bg-surface-hover text-foreground"
          )}
        >
          <span aria-hidden className={cn("size-3 rounded-full", a.swatch)} />
          {t(a.labelKey)}
        </button>
      ))}
    </div>
  )
}

const Row = ({ label, children }: { label: string; children: ReactNode }) => (
  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border py-3 first:pt-0">
    <span className="text-sm text-muted-foreground">{label}</span>
    {children}
  </div>
)

/** Theme (dark / light), accent colour, UI language and "Reduce motion". Each persists on its own (localStorage). */
export const AppearanceTab = () => {
  const { t, i18n } = useTranslation()
  const { theme, setTheme, accent, setAccent, reduceMotion, setReduceMotion } = useTheme()
  const showHints = useShortcutHints(s => s.show)
  const setShowHints = useShortcutHints(s => s.setShow)
  const language = i18n.resolvedLanguage === "id" ? "id" : "en"

  return (
    <div>
      <Row label={t("settings.theme")}>
        <Segmented
          label={t("settings.theme")}
          value={theme}
          options={[
            { value: "light", label: t("settings.themeLight") },
            { value: "dark", label: t("settings.themeDark") }
          ]}
          onChange={setTheme}
        />
      </Row>
      <Row label={t("settings.accent")}>
        <AccentPicker label={t("settings.accent")} value={accent} onChange={setAccent} />
      </Row>
      <Row label={t("settings.language")}>
        <Segmented
          label={t("settings.language")}
          value={language}
          options={LANGUAGES}
          onChange={lng => void i18n.changeLanguage(lng)}
        />
      </Row>
      <Row label={t("settings.shortcutHints")}>
        <Switch
          checked={showHints}
          onCheckedChange={checked => setShowHints(checked)}
          aria-label={t("settings.shortcutHints")}
        />
      </Row>
      <Row label={t("settings.reduceMotion")}>
        <Switch checked={reduceMotion} onCheckedChange={setReduceMotion} aria-label={t("settings.reduceMotion")} />
      </Row>
    </div>
  )
}
