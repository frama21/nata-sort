import { useTranslation } from "react-i18next"

/**
 * What the changelog tab shows when its chunk fails to download: a message instead of an error that would replace the
 * whole workspace (and close the open project).
 * @returns The message.
 */
export const ChangelogUnavailable = () => {
  const { t } = useTranslation()
  return (
    <p role="alert" className="text-sm text-muted-foreground">
      {t("settings.changelogFailed")}
    </p>
  )
}
