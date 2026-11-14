import type { ReactNode } from "react"
import { useTranslation } from "react-i18next"

import { SegmentedControl, type SegmentedOption } from "@/shared/components/ui/segmented-control"
import { Switch } from "@/shared/components/ui/switch"
import { useMediaQuery } from "@/shared/lib/useMediaQuery"
import { useShortcutHints } from "@/shared/stores/shortcut-hints.store"
import { useTheme } from "../../providers"
import type { Accent } from "../../providers/ThemeProvider"

// Language names are shown in their own language so they stay recognizable after a wrong switch.
const LANGUAGES: SegmentedOption<"en" | "id">[] = [
  { value: "en", label: "English" },
  { value: "id", label: "Bahasa Indonesia" }
]

// The accent is one of the three suite logo colours; each swatch shows that logo colour itself.
const ACCENTS: { value: Accent; swatch: string; labelKey: string }[] = [
  { value: "nata", swatch: "bg-(--nata-accent)", labelKey: "settings.accentNata" },
  { value: "rona", swatch: "bg-(--rona-accent)", labelKey: "settings.accentRona" },
  { value: "kala", swatch: "bg-(--kala-accent)", labelKey: "settings.accentKala" }
]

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
  const hasMouse = useMediaQuery("(hover: hover) and (pointer: fine)") // the legend is for a mouse and keyboard
  const showHints = useShortcutHints(s => s.show)
  const setShowHints = useShortcutHints(s => s.setShow)
  const language = i18n.resolvedLanguage === "id" ? "id" : "en"

  return (
    <div>
      <Row label={t("settings.theme")}>
        <SegmentedControl
          label={t("settings.theme")}
          value={theme}
          options={[
            { value: "light", label: t("settings.themeLight") },
            { value: "dark", label: t("settings.themeDark") }
          ]}
          onValueChange={setTheme}
        />
      </Row>
      <Row label={t("settings.accent")}>
        <SegmentedControl
          label={t("settings.accent")}
          value={accent}
          onValueChange={setAccent}
          options={ACCENTS.map(a => ({
            value: a.value,
            label: (
              <>
                <span aria-hidden className={`size-3 rounded-full ${a.swatch}`} />
                {t(a.labelKey)}
              </>
            )
          }))}
        />
      </Row>
      <Row label={t("settings.language")}>
        <SegmentedControl
          label={t("settings.language")}
          value={language}
          options={LANGUAGES}
          onValueChange={lng => void i18n.changeLanguage(lng)}
        />
      </Row>
      {hasMouse && (
        <Row label={t("settings.shortcutHints")}>
          <Switch
            checked={showHints}
            onCheckedChange={checked => setShowHints(checked)}
            aria-label={t("settings.shortcutHints")}
          />
        </Row>
      )}
      <Row label={t("settings.reduceMotion")}>
        <Switch checked={reduceMotion} onCheckedChange={setReduceMotion} aria-label={t("settings.reduceMotion")} />
      </Row>
    </div>
  )
}
