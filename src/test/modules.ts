import { resolve } from "node:path"

const ROOT = resolve(import.meta.dir, "../..")
const OURS = [`${ROOT}/src/`, `${ROOT}/mcp/`]

/** Forgets every loaded app module, so the next `await import()` evaluates it afresh (what `vi.resetModules` did). */
export function resetModules(): void {
  const cache = (require as unknown as { cache: Record<string, unknown> }).cache
  for (const key of Object.keys(cache)) if (OURS.some(dir => key.startsWith(dir))) delete cache[key]
}
