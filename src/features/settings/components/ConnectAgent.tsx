import { Trans, useTranslation } from "react-i18next"

import { AccordionSection } from "@/shared/components/ui/accordion"
import { useMcpStore } from "@/shared/stores/mcp.store"
import { MCP_AGENT_GROUPS } from "../constants"
import { agentGroupSnippet, agentGroupTitle, currentMcpContext } from "../helpers"
import { ConfigBlock } from "./ConfigBlock"

/**
 * "Connect an AI agent" (design-system/components/SettingsDialog): hint, three steps and, in step 1, one folded
 * section per config format ("Cara memakai per agent"), each with how to use it per agent and its own copyable
 * config. The first section, the shared `mcpServers` format, starts open.
 * @returns The section.
 */
export const ConnectAgent = () => {
  const { t } = useTranslation()
  const port = useMcpStore(s => s.port)
  const ctx = currentMcpContext()
  const code = <code className="font-mono text-xs" />
  return (
    <div className="flex min-w-0 flex-col gap-2 pt-3">
      <h3 className="text-sm font-medium">{t("settings.mcpConnect")}</h3>
      <p className="text-xs text-muted-foreground">{t("settings.mcpConnectHint")}</p>
      <ol className="flex min-w-0 list-decimal flex-col gap-2 pl-5 text-sm text-muted-foreground">
        <li className="min-w-0">
          <Trans i18nKey="settings.mcpStep1" components={{ code }} />
          <div className="mt-2 flex min-w-0 flex-col gap-2">
            <p className="text-xs">{t("settings.mcpAgentsHint")}</p>
            <div className="border-t border-border">
              {MCP_AGENT_GROUPS.map((group, i) => {
                const title = agentGroupTitle(group)
                const [only] = group.agents
                return (
                  <AccordionSection
                    key={group.id}
                    title={title}
                    summary={<span dir="ltr">{group.summary}</span>}
                    defaultOpen={i === 0}
                    flush
                  >
                    {group.agents.length === 1 && only ? (
                      <p>
                        <Trans i18nKey={only.howKey} components={{ code }} />
                      </p>
                    ) : (
                      <ul className="flex flex-col gap-1.5">
                        {group.agents.map(agent => (
                          <li key={agent.name}>
                            <span className="font-medium text-foreground">{agent.name}</span>:{" "}
                            <Trans i18nKey={agent.howKey} components={{ code }} />
                          </li>
                        ))}
                      </ul>
                    )}
                    <ConfigBlock
                      snippet={agentGroupSnippet(group, port, ctx)}
                      label={t("settings.mcpCopyFor", { agent: title })}
                    />
                  </AccordionSection>
                )
              })}
            </div>
          </div>
        </li>
        <li>{t("settings.mcpStep2")}</li>
        <li>{t("settings.mcpStep3")}</li>
      </ol>
    </div>
  )
}
