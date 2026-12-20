// The audit log of what the AI agent did through the bridge: `.nata-sort-mcp-log.jsonl` in the project folder, one
// JSON line per call, the last 1,000 kept (design-system/foundations/Mcp.mdx, "Log audit"). The writer is the engine's
// `appendAudit`; what is left here is how a call is shortened for the log.
import { MAX_LIST, MAX_STRING, MAX_SUMMARY } from "../constants"

/**
 * Shortens tool parameters for the log: long strings are cut, long lists become a count.
 * @param value The parameters.
 * @returns A compact copy.
 */
export const compactParams = (value: unknown): unknown => {
  if (typeof value === "string") return value.length > MAX_STRING ? `${value.slice(0, MAX_STRING)}…` : value
  if (Array.isArray(value))
    return value.length > MAX_LIST
      ? { count: value.length, first: value.slice(0, MAX_LIST).map(compactParams) }
      : value.map(compactParams)
  if (typeof value === "object" && value !== null)
    return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, compactParams(v)]))
  return value
}

/**
 * A one-line account of a result: its scalar fields only (no lists).
 * @param data What the call returned.
 * @returns The summary, at most 120 characters.
 */
export const summarize = (data: unknown): string => {
  if (data === undefined || data === null) return ""
  if (typeof data !== "object")
    return (data as string | number | boolean | bigint).toString().slice(0, MAX_SUMMARY)
  const scalars = Object.entries(data).filter(([, v]) => typeof v !== "object" || v === null)
  return JSON.stringify(Object.fromEntries(scalars)).slice(0, MAX_SUMMARY)
}
