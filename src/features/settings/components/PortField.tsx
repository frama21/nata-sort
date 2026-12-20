import { useState } from "react"
import { useTranslation } from "react-i18next"

import { Input } from "@/shared/components/ui/input"
import { isMcpPort, useMcpStore } from "@/shared/stores/mcp.store"

/**
 * The port field: applied when it loses focus or on Enter; a value out of range is refused with a message.
 * @returns The field.
 */
export const PortField = () => {
  const { t } = useTranslation()
  const port = useMcpStore(s => s.port)
  const setPort = useMcpStore(s => s.setPort)
  const [draft, setDraft] = useState<string | null>(null)
  const [error, setError] = useState(false)
  const commit = () => {
    if (draft === null) return
    const n = Number(draft)
    if (isMcpPort(n)) {
      setPort(n)
      setDraft(null)
      setError(false)
    } else setError(true)
  }
  return (
    <div className="w-28">
      <Input
        type="number"
        inputMode="numeric"
        min={1024}
        max={65535}
        aria-label={t("settings.claudePort")}
        value={draft ?? String(port)}
        error={error ? t("settings.claudePortInvalid") : undefined}
        onChange={e => {
          setDraft(e.target.value)
          setError(false)
        }}
        onBlur={() => {
          if (draft === null) return
          if (isMcpPort(Number(draft))) commit()
          else {
            setDraft(null)
            setError(false)
          }
        }}
        onKeyDown={e => e.key === "Enter" && commit()}
      />
    </div>
  )
}
