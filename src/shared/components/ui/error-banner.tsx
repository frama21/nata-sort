import { XIcon } from "lucide-react"
import { useTranslation } from "react-i18next"

import { Banner } from "@/shared/components/ui/banner"
import { Button } from "@/shared/components/ui/button"

interface ErrorBannerProps {
  message: string
  onClose: () => void
}

/** The session's last error, with a way to dismiss it. */
export const ErrorBanner = ({ message, onClose }: ErrorBannerProps) => {
  const { t } = useTranslation()
  return (
    <div className="m-3 max-w-md">
      <Banner
        tone="danger"
        title={message}
        action={
          <Button variant="text" icon size="small" label={t("common.close")} onClick={onClose}>
            <XIcon />
          </Button>
        }
      />
    </div>
  )
}
