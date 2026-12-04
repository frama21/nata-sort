import { useTranslation } from "react-i18next"
import { FolderOpen } from "lucide-react"

import { NataMark } from "@/shared/components/brand/NataMark"
import { Button } from "@/shared/components/ui/button"

interface ResumeProjectProps {
  /** The project folder's name, from the recent list. */
  name: string
  busy: boolean
  onResume: () => void
  onBack: () => void
}

/**
 * Shown on a project URL after a refresh when the folder's permission lapsed (design-system Launcher,
 * "Lanjutkan project"): the browser grants access again only from a click, so the user resumes explicitly
 * or goes back to the start screen.
 */
export const ResumeProject = ({ name, busy, onResume, onBack }: ResumeProjectProps) => {
  const { t } = useTranslation()
  return (
    <div className="flex h-full flex-col items-center justify-center gap-6 px-4 text-center">
      <NataMark className="size-12 text-brand-ink dark:text-brand-paper" />
      <div className="max-w-sm space-y-2">
        <h2 className="text-lg font-semibold break-words">{name}</h2>
        <p className="text-sm text-muted-foreground">{t("sorter.resumeBody")}</p>
      </div>
      <div className="flex flex-col items-center gap-2">
        <Button variant="flat" color="accent" prependIcon={<FolderOpen />} onClick={onResume} disabled={busy}>
          {t("sorter.resumeButton")}
        </Button>
        <Button variant="text" size="small" onClick={onBack} disabled={busy}>
          {t("sorter.resumeBack")}
        </Button>
      </div>
    </div>
  )
}
