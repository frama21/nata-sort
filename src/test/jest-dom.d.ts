/** Types the jest-dom matchers (`toBeInTheDocument`, ...) that `dom.ts` registers on bun's `expect`. */
import type { TestingLibraryMatchers } from "@testing-library/jest-dom/matchers"

declare module "bun:test" {
  // oxlint-disable-next-line typescript/no-empty-object-type -- the documented way to merge matchers into bun:test
  interface Matchers<T> extends TestingLibraryMatchers<unknown, T> {}
  // oxlint-disable-next-line typescript/no-empty-object-type -- same
  interface AsymmetricMatchers extends TestingLibraryMatchers<unknown, void> {}
}
