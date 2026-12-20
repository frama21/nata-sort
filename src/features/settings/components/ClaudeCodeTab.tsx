import { useTranslation } from "react-i18next"

import { Spinner } from "@/shared/components/ui/spinner"
import { Switch } from "@/shared/components/ui/switch"
import { useMcpStore } from "@/shared/stores/mcp.store"
import { MCP_STATUS } from "../constants"
import { ConnectAgent } from "./ConnectAgent"
import { PortField } from "./PortField"
import { SettingRow } from "./SettingRow"

/**
 * Settings > MCP (design-system/components/SettingsDialog): the switch that lets Claude Code control this
 * tab, the connection status, the port, and how to set it up. Off by default; off opens no connection.
 * @returns The tab's content.
 */
export const ClaudeCodeTab = () => {
  const { t } = useTranslation()
  const enabled = useMcpStore(s => s.enabled)
  const setEnabled = useMcpStore(s => s.setEnabled)
  const status = useMcpStore(s => (s.enabled ? s.status : "off"))
  const shown = MCP_STATUS[status]
  return (
    <div>
      <SettingRow label={t("settings.claudeAllow")} hint={t("settings.claudeHint")}>
        <Switch checked={enabled} onCheckedChange={setEnabled} aria-label={t("settings.claudeAllow")} />
      </SettingRow>
      <SettingRow label={t("settings.claudeStatus")}>
        <span data-testid="claude-status" className={`flex items-center gap-2 text-sm ${shown.tone}`}>
          {status === "waiting" && <Spinner className="size-3.5" />}
          {t(shown.key)}
        </span>
      </SettingRow>
      <SettingRow label={t("settings.claudePort")} hint={t("settings.claudePortHint")}>
        <PortField />
      </SettingRow>
      <ConnectAgent />
    </div>
  )
}
