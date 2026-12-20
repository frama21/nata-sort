export interface McpConfigContext {
  /** `location.origin`: the app serves its MCP package at `/mcp` there, in dev and in production. */
  origin: string
}

/** One agent in a section of "Cara memakai per agent": its name and the key of its how-to sentence. */
export interface McpAgent {
  name: string
  howKey: string
}

/**
 * A section of "Cara memakai per agent" (design-system SettingsDialog): the agents that read the same config format
 * and the summary shown while it is closed. Its config text is `agentGroupSnippet`.
 */
export interface McpAgentGroup {
  id: string
  /** The format's name for the shared section, else the agent's config file. */
  summary: string
  agents: readonly McpAgent[]
}

/** How the connection to the agent shows in the status row: the key of its text and its colour class. */
export interface McpStatusView {
  key: string
  tone: string
}

/** Props of the copyable config block. */
export interface ConfigBlockProps {
  /** The config text. */
  snippet: string
  /** The copy button's label. */
  label: string
}
