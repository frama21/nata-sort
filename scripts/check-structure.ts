#!/usr/bin/env node
// Folder and file structure of "Structure Base Code Project Frontend ReactJS" (section 4.1 and 9), for the folders
// in SCOPES: one folder per kind of content, one suffixed file per topic, a barrel in every folder, imports only through
// barrels, layers pointing down, size limits, and the test pyramid layout. Two kinds of scope:
// - `core` (engines): explicit `.ts` extensions on relative imports (so Node type stripping can run core), engine doors.
// - `features` (`src/features/<module>`): React kinds (`components/`, `pages/`, `locales/`), extension-less imports,
//   pages that only orchestrate, no React in the pure layers, other modules only through their `index.ts`.
// The rules that need the syntax tree (types, constants, hooks and `export *` outside their folders, hook calls in
// pages) are the oxlint rule `nata/structure`. The rules live in structure-rules.ts, structure-core.ts and
// structure-feature.ts.
// Usage: bun scripts/check-structure.ts   (exit 1 on any violation)
import { existsSync, readdirSync, statSync } from "node:fs"
import { join, relative, sep } from "node:path"
import { checkCore } from "./structure-core"
import { checkFeature } from "./structure-feature"
import type { Ctx } from "./structure-rules"

/** Folders under `src/` the rules apply to. PENDING (not yet restructured): shared, app. */
export const SCOPES = ["core", "features"]
/**
 * Modules under `src/features` that are exempt until they are restructured. Shrink this list as each module is
 * moved; when it is empty every feature module must follow the rules.
 */
export const PENDING: string[] = []

/** Checking options: `pending` replaces PENDING (modules under `src/features` that are exempt). */
export interface StructureOptions {
  pending?: string[]
}

/**
 * Checks the structure rules under `<root>/src/<scope>` for every scope.
 * @param root - The repository root.
 * @param scopes - Folders under `src/` to check: `features` uses the feature rules, any other name the core rules.
 * @param options - Optional overrides, e.g. the pending feature modules.
 * @returns One message per violation, empty when the structure is right.
 */
export const checkStructure = (
  root: string,
  scopes: string[] = SCOPES,
  options: StructureOptions = {}
): string[] => {
  const pending = options.pending ?? PENDING
  const src = join(root, "src")
  const ctx: Ctx = { src, problems: [], rel: p => relative(src, p).split(sep).join("/") }
  for (const scope of scopes) {
    const top = join(src, scope)
    if (!existsSync(top)) continue
    if (scope !== "features") checkCore(ctx, top)
    else
      for (const mod of readdirSync(top))
        if (!pending.includes(mod) && statSync(join(top, mod)).isDirectory()) checkFeature(ctx, join(top, mod))
  }
  return ctx.problems
}

if (import.meta.main) {
  const problems = checkStructure(process.cwd())
  if (problems.length) {
    console.error(`Structure check failed (${problems.length}):\n- ${problems.join("\n- ")}`)
    process.exit(1)
  }
  console.log(
    `Structure check passed: ${SCOPES.join(", ")} (pending modules in features: ${PENDING.join(", ") || "none"}).`
  )
}
