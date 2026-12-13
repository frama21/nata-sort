import { Copy } from "lucide-react"
import { useState, type ReactNode } from "react"
import { Trans, useTranslation } from "react-i18next"

import { AccordionSection } from "@/shared/components/ui/accordion"
import { Button } from "@/shared/components/ui/button"
import { Input } from "@/shared/components/ui/input"
import { Spinner } from "@/shared/components/ui/spinner"
import { Switch } from "@/shared/components/ui/switch"
import { isMcpPort, useMcpStore, type McpStatus } from "@/shared/stores/mcp.store"
import { currentMcpContext, MCP_CONFIG_FORMATS, mcpConfigSnippet } from "./mcp-config"
import { addStatus } from "@/shared/stores/status.store"

const Row = ({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) => (
  <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-b border-border py-3 first:pt-0 last:border-b-0">
    <span className="flex min-w-0 flex-1 basis-48 flex-col gap-0.5">
      <span className="text-sm font-medium">{label}</span>
      {hint && <span className="text-xs text-muted-foreground">{hint}</span>}
    </span>
    {children}
  </div>
)

const STATUS: Record<McpStatus, { key: string; tone: string }> = {
  off: { key: "settings.claudeOff", tone: "text-muted-foreground" },
  waiting: { key: "settings.claudeWaiting", tone: "text-foreground" },
  connected: { key: "settings.claudeConnected", tone: "text-success" },
  "other-tab": { key: "settings.claudeOtherTab", tone: "text-warning" }
}

/** The port field: applied when it loses focus or on Enter; a value out of range is refused with a message. */
const PortField = () => {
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

const CODE = <code className="font-mono text-xs" />

/**
 * A config to paste, with its copy button in the top right corner.
 * @param props The component props.
 * @param props.snippet The config text.
 * @returns The block.
 */
const ConfigBlock = ({ snippet }: { snippet: string }) => {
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
      <Button
        variant="text"
        size="small"
        icon
        label={t("settings.mcpCopy")}
        className="absolute top-1.5 right-1.5"
        onClick={copy}
      >
        <Copy />
      </Button>
    </div>
  )
}

/**
 * "Connect an AI agent" (design-system/components/SettingsDialog): hint, three steps, the copyable config in the
 * `mcpServers` format and, folded below it, the formats some agents read instead ("Format agent lain").
 * @returns The section.
 */
const ConnectAgent = () => {
  const { t } = useTranslation()
  const port = useMcpStore(s => s.port)
  const ctx = currentMcpContext()
  return (
    <div className="flex min-w-0 flex-col gap-2 pt-3">
      <h3 className="text-sm font-medium">{t("settings.mcpConnect")}</h3>
      <p className="text-xs text-muted-foreground">{t("settings.mcpConnectHint")}</p>
      <ol className="flex min-w-0 list-decimal flex-col gap-2 pl-5 text-sm text-muted-foreground">
        <li className="min-w-0">
          <Trans i18nKey="settings.mcpStep1" components={{ code: CODE }} />
          <div className="mt-2 flex min-w-0 flex-col gap-2">
            <ConfigBlock snippet={mcpConfigSnippet(port, ctx)} />
            <p className="text-xs">
              <Trans i18nKey="settings.mcpOtherFormats" components={{ code: CODE }} />
            </p>
            <div>
              {MCP_CONFIG_FORMATS.map(f => (
                <AccordionSection key={f.title} title={f.title} summary={<span dir="ltr">{f.file}</span>} flush>
                  <ConfigBlock snippet={f.snippet(port, ctx)} />
                </AccordionSection>
              ))}
            </div>
          </div>
        </li>
        <li>{t("settings.mcpStep2")}</li>
        <li>{t("settings.mcpStep3")}</li>
      </ol>
    </div>
  )
}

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
  const shown = STATUS[status]
  return (
    <div>
      <Row label={t("settings.claudeAllow")} hint={t("settings.claudeHint")}>
        <Switch checked={enabled} onCheckedChange={setEnabled} aria-label={t("settings.claudeAllow")} />
      </Row>
      <Row label={t("settings.claudeStatus")}>
        <span data-testid="claude-status" className={`flex items-center gap-2 text-sm ${shown.tone}`}>
          {status === "waiting" && <Spinner className="size-3.5" />}
          {t(shown.key)}
        </span>
      </Row>
      <Row label={t("settings.claudePort")} hint={t("settings.claudePortHint")}>
        <PortField />
      </Row>
      <ConnectAgent />
    </div>
  )
}
