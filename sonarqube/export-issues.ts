#!/usr/bin/env bun
// Exports the open SonarQube issues and the security hotspots of this project into sonarqube/ISSUES.md.
// Run it with `bun run sonar:export` (loads sonarqube/.env, which holds SONAR_TOKEN). It does not scan: it reads what
// the last `bun run sonar` produced, against the files as they are on disk now.
import { readFileSync, writeFileSync } from "node:fs"
import { dirname, join } from "node:path"
import { fileURLToPath } from "node:url"

const DIR = dirname(fileURLToPath(import.meta.url))
const ROOT = join(DIR, "..")
const PAGE_SIZE = 500
/** Lines of context above and below the flagged range. */
const SNIPPET_CONTEXT = 2
const LANG_BY_EXT: Record<string, string> = { ts: "ts", tsx: "tsx", js: "js", jsx: "jsx", json: "json" }

interface TextRange {
  startLine: number
  endLine: number
}
interface Issue {
  key: string
  rule: string
  severity: string
  type: string
  component: string
  line?: number
  message: string
  textRange?: TextRange
}
interface Hotspot {
  key: string
  component: string
  line?: number
  message: string
  vulnerabilityProbability: string
  textRange?: TextRange
}

const token = process.env.SONAR_TOKEN
if (!token) {
  console.error("SONAR_TOKEN is not set. Run `bun run sonar:setup` once (see sonarqube/README.md).")
  process.exit(1)
}
const hostUrl = `http://localhost:${process.env.SONARQUBE_PORT || "9000"}`
const projectKey = readFileSync(join(DIR, "sonar-project.properties"), "utf8")
  .match(/^sonar\.projectKey=(.+)$/m)?.[1]
  ?.trim()
if (!projectKey) {
  console.error("Could not read sonar.projectKey from sonarqube/sonar-project.properties")
  process.exit(1)
}

const fileLines = new Map<string, string[] | null>()

/**
 * Reads a source file once.
 * @param relPath - Path relative to the repo root.
 * @returns Its lines, or null when it is gone.
 */
function readLines(relPath: string): string[] | null {
  if (!fileLines.has(relPath)) {
    try {
      fileLines.set(relPath, readFileSync(join(ROOT, relPath), "utf8").split("\n"))
    } catch {
      fileLines.set(relPath, null)
    }
  }
  return fileLines.get(relPath) ?? null
}

/**
 * Renders a fenced, line-numbered snippet around a range, the flagged lines marked with a leading `>`.
 * @param relPath - Path relative to the repo root.
 * @param range - The 1-based, inclusive line range Sonar flagged.
 * @returns The fenced block, or null when the file cannot be read.
 */
function buildSnippet(relPath: string, range: TextRange): string | null {
  const lines = readLines(relPath)
  if (!lines) return null
  const from = Math.max(1, range.startLine - SNIPPET_CONTEXT)
  const to = Math.min(lines.length, range.endLine + SNIPPET_CONTEXT)
  const width = String(to).length
  const body: string[] = []
  for (let n = from; n <= to; n++) {
    const marker = n >= range.startLine && n <= range.endLine ? ">" : " "
    body.push(`${marker} ${String(n).padStart(width)} | ${lines[n - 1] ?? ""}`)
  }
  const lang = LANG_BY_EXT[relPath.split(".").pop() ?? ""] ?? ""
  return `\`\`\`${lang}\n${body.join("\n")}\n\`\`\``
}

/**
 * Fetches every page of a SonarQube list endpoint.
 * @param path - The endpoint path.
 * @param params - Its query parameters.
 * @param itemsKey - The response field that holds the items.
 * @param total - How the response states the overall count.
 * @returns All items.
 */
async function fetchAllPages<T>(
  path: string,
  params: Record<string, string>,
  itemsKey: string,
  total: (body: Record<string, unknown>) => number
): Promise<T[]> {
  const items: T[] = []
  for (let page = 1; ; page++) {
    const url = new URL(`${hostUrl}${path}`)
    for (const [k, v] of Object.entries({ ...params, p: String(page), ps: String(PAGE_SIZE) }))
      url.searchParams.set(k, v)
    const res = await fetch(url, { headers: { Authorization: `Bearer ${token}` } })
    if (!res.ok) throw new Error(`${path} -> HTTP ${res.status}: ${await res.text()}`)
    const body = (await res.json()) as Record<string, unknown>
    const batch = body[itemsKey] as T[]
    items.push(...batch)
    if (items.length >= total(body) || batch.length === 0) return items
  }
}

/**
 * Counts items by one of their fields.
 * @param list - The items.
 * @param pick - Which field to count.
 * @returns Count per value.
 */
function countBy<T>(list: T[], pick: (item: T) => string): Record<string, number> {
  const out: Record<string, number> = {}
  for (const item of list) out[pick(item)] = (out[pick(item)] ?? 0) + 1
  return out
}

const stripProject = (component: string): string => component.slice(projectKey.length + 1)
const byLocation = (a: { component: string; line?: number }, b: { component: string; line?: number }): number =>
  a.component.localeCompare(b.component) || (a.line ?? 0) - (b.line ?? 0)

process.stdout.write(`Fetching issues for ${projectKey} from ${hostUrl} ...` + "\n")
const issues = await fetchAllPages<Issue>(
  "/api/issues/search",
  { componentKeys: projectKey, resolved: "false" },
  "issues",
  body => body.total as number
)

process.stdout.write(`Fetching security hotspots for ${projectKey} ...` + "\n")
let hotspots: Hotspot[] = []
let hotspotsError: string | null = null
try {
  hotspots = await fetchAllPages<Hotspot>(
    "/api/hotspots/search",
    { projectKey, status: "TO_REVIEW" },
    "hotspots",
    body => (body.paging as { total: number }).total
  )
} catch (err) {
  // A Global Analysis Token cannot read this endpoint; a User Token with Browse permission can.
  hotspotsError = err instanceof Error ? err.message : String(err)
  console.warn(`Skipping hotspots (${hotspotsError}). Use a User Token to include them.`)
}

const out: string[] = []
const snippetOf = (path: string, range: TextRange | undefined): void => {
  const snippet = range && buildSnippet(path, range)
  if (!snippet) return
  out.push("")
  for (const l of snippet.split("\n")) out.push(`  ${l}`)
  out.push("")
}

out.push(`# SonarQube Issues Report: ${projectKey}`, "")
out.push(`Generated: ${new Date().toISOString()}`)
out.push(`Dashboard: ${hostUrl}/dashboard?id=${projectKey}`)
out.push("Scope: open issues only (resolved and closed excluded) plus hotspots pending review.", "")
out.push("## Summary", "")
out.push(
  hotspotsError
    ? `Total open issues: **${issues.length}**. Hotspots: not included (${hotspotsError}).`
    : `Total open issues: **${issues.length}**. Hotspots to review: **${hotspots.length}**.`,
  ""
)
const severityCounts = countBy(issues, i => i.severity)
out.push("| Severity | Count |", "|---|---|")
const severities = ["BLOCKER", "CRITICAL", "MAJOR", "MINOR", "INFO"]
for (const sev of severities) if (severityCounts[sev]) out.push(`| ${sev} | ${severityCounts[sev]} |`)
out.push("", "| Type | Count |", "|---|---|")
for (const [type, n] of Object.entries(countBy(issues, i => i.type))) out.push(`| ${type} | ${n} |`)

out.push("", "## Issues by Severity")
for (const sev of severities) {
  const group = issues.filter(i => i.severity === sev).sort(byLocation)
  if (group.length === 0) continue
  out.push("", `### ${sev} (${group.length})`, "")
  for (const issue of group) {
    const path = stripProject(issue.component)
    const link = `${hostUrl}/project/issues?id=${projectKey}&issues=${issue.key}&open=${issue.key}`
    out.push(
      `- **[${issue.type}]** \`${issue.line ? `${path}:${issue.line}` : path}\`: ${issue.message} (rule: \`${issue.rule}\`) [open](${link})`
    )
    snippetOf(path, issue.textRange)
  }
}

if (hotspots.length > 0) {
  out.push("", "## Security Hotspots")
  for (const prob of ["HIGH", "MEDIUM", "LOW"]) {
    const group = hotspots.filter(h => h.vulnerabilityProbability === prob).sort(byLocation)
    if (group.length === 0) continue
    out.push("", `### ${prob} probability (${group.length})`, "")
    for (const h of group) {
      const path = stripProject(h.component)
      out.push(
        `- \`${h.line ? `${path}:${h.line}` : path}\`: ${h.message} [review](${hostUrl}/security_hotspots?id=${projectKey}&hotspots=${h.key})`
      )
      snippetOf(path, h.textRange)
    }
  }
}
if (issues.length === 0 && hotspots.length === 0) out.push("", "No open issues or hotspots. Clean scan.")

const outPath = join(DIR, "ISSUES.md")
writeFileSync(outPath, out.join("\n") + "\n")
process.stdout.write(`Wrote ${outPath} (${issues.length} issues, ${hotspots.length} hotspots)` + "\n")
