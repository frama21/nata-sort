import { Copy } from "lucide-react"
import { useTranslation } from "react-i18next"

import { Button } from "@/shared/components/ui/button"
import { addStatus } from "@/shared/stores/status.store"
import type { ConfigBlockProps } from "../types"

/**
 * A config to paste, with its copy button in the top right corner.
 * @param props The component props.
 * @param props.snippet The config text.
 * @param props.label The copy button's label.
 * @returns The block.
 */
export const ConfigBlock = ({ snippet, label }: ConfigBlockProps) => {
  const { t } = useTranslation()
  const copy = () => {
    void navigator.clipboard
      .writeText(snippet)
      .then(() => addStatus({ type: "success", message: t("toast.mcpCopied"), icon: "folder" }))
      .catch(() => undefined)
  }
  return (
    <div className="relative min-w-0">
      <pre
        dir="ltr"
        className="max-w-full overflow-x-auto rounded-md border border-border bg-surface-raised p-3 font-mono text-xs whitespace-pre text-foreground"
      >
        {snippet}
      </pre>
      <Button variant="text" size="small" icon label={label} className="absolute top-1.5 right-1.5" onClick={copy}>
        <Copy />
      </Button>
    </div>
  )
}
