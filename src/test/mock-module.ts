import { mock, type Mock } from "bun:test"

/**
 * Replaces some exports of a module for the rest of the test file (what `vi.mock` did), keeping the others.
 * Modules that already imported it see the replacement too. Bun links imports by name, so a replacement that
 * leaves out an export some module imports fails at link time; Vitest failed only when that export was read.
 */
export async function mockModule<T extends object>(
  path: string,
  replace: (real: T) => Record<string, unknown> | Promise<Record<string, unknown>>
): Promise<void> {
  // A copy: the namespace object itself would point at the mock once it is installed (a wrapper calling it would recurse).
  const real = { ...(await import(path)) } as T
  const patch = await replace(real)
  mock.module(path, () => ({ ...real, ...patch }))
}

type AnyFn = (...args: never[]) => unknown

/** The mock behind a function the test replaced (what `vi.mocked` did): a cast, nothing runs. */
export const mocked = <T extends AnyFn>(fn: T) => fn as unknown as Mock<(...args: Parameters<T>) => ReturnType<T>>
