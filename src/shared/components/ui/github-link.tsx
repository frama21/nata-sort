import { useTranslation } from "react-i18next"

import { buttonVariants } from "@/shared/components/ui/button"
import { WithTooltip } from "@/shared/components/ui/tooltip"
import { appConfig } from "@/shared/lib/app-config"

// The `github` mark from design-system/lib/icons.tsx (lucide retired its brand icons in 1.x).
const GithubIcon = () => (
  <svg
    aria-hidden
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth={2}
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    <path d="M15 22v-4a4.8 4.8 0 0 0-1-3.5c3 0 6-2 6-5.5.08-1.25-.27-2.48-1-3.5.28-1.15.28-2.35 0-3.5 0 0-1 0-3 1.5-2.64-.5-5.36-.5-8 0C6 2 5 2 5 2c-.3 1.15-.3 2.35 0 3.5A5.403 5.403 0 0 0 4 9c0 3.5 3 5.5 6 5.5-.39.49-.68 1.05-.85 1.65-.17.6-.22 1.23-.15 1.85v4" />
    <path d="M9 18c-4.51 2-5-2-7-2" />
  </svg>
)

/**
 * An icon button that opens NATA's repository in a new tab (design-system TopBar and SettingsDialog, 2026-12-14):
 * `text` in the start screen's top bar, `outlined` in Settings > About.
 * @param props The component props.
 * @param props.variant The button variant.
 * @returns The link, with its tooltip.
 */
export const GithubLink = ({ variant }: { variant: "text" | "outlined" }) => {
  const { t } = useTranslation()
  return (
    <WithTooltip label={t("settings.github")}>
      <a
        href={appConfig.repoUrl}
        target="_blank"
        rel="noopener noreferrer"
        aria-label={t("settings.github")}
        data-color="neutral"
        className={buttonVariants({ variant, size: "small", icon: true })}
      >
        <GithubIcon />
      </a>
    </WithTooltip>
  )
}
