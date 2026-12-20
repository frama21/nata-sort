import "@/test/node-env"
import { vi } from "bun:test"

import type { PhotoMetadata } from "@/core/media"
import { configureCore, resetCore, type Notice } from "@/core/ports"
import { createSession, type Session } from "@/core/session"
import { makeDir, type FakeDir } from "@/test/catalog-fake-fs"
import { mockModule } from "@/test/mock-module"

// Every metadata read is recorded; a test can take it over with `reader.run` to hold, fail or answer a read itself.
export const reader = {
  calls: [] as string[],
  run: null as null | ((file: File) => Promise<PhotoMetadata>)
}
await mockModule<typeof import("@/core/media/services/metadata.service")>(
  "@/core/media/services/metadata.service",
  real => ({
    extractMetadata: (file: File, deep?: boolean) => {
      reader.calls.push(file.name)
      return reader.run ? reader.run(file) : real.extractMetadata(file, deep)
    }
  })
)

/**
 * A new session on a clean core, with the notices it tells collected. Call it in `beforeEach`.
 * @returns The session and the list of its notices.
 */
export const freshSession = (): { session: Session; notices: Notice[] } => {
  reader.calls = []
  reader.run = null
  vi.spyOn(console, "warn").mockImplementation(() => {})
  const notices: Notice[] = []
  resetCore()
  configureCore({ notify: n => void notices.push(n) })
  return { session: createSession(), notices }
}

/**
 * Ends a session made by `freshSession`. Call it in `afterEach`.
 * @param session - The session.
 */
export const endSession = (session: Session) => {
  session.dispose()
  resetCore()
}

/**
 * A project folder with these files.
 * @param names - File names.
 * @returns The folder.
 */
export const project = (names: string[]): FakeDir => {
  const dir = makeDir("Trip")
  for (const n of names) dir.files.set(n, new File([`content of ${n}`], n))
  return dir
}

export const tick = () => new Promise<void>(resolve => queueMicrotask(resolve))

/**
 * The notices as `kind:code`.
 * @param notices - The notices.
 * @returns One string per notice.
 */
export const kinds = (notices: Notice[]) =>
  notices.map(n => (n.kind === "clear" ? "clear" : `${n.kind}:${n.code}`))
