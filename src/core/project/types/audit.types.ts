export interface AuditEntry {
  at: string
  tool: string
  /** Short: file contents never appear, long lists are cut. */
  params: unknown
  ok: boolean
  summary?: string
  error?: string
}
