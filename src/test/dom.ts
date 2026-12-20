/**
 * The browser the component, hook and store tests run in (happy-dom), as Vitest's DOM environment gave them.
 * `bun test` loads module graphs, CommonJS ones included, before a test file's own code runs, so this cannot be an
 * opt-in import: it is installed by the preload (dom-setup.ts) and a test that needs plain Node imports
 * `@/test/node-env` first. Needs `bun test --isolate` (implied by `--parallel`) so nothing leaks into the next file.
 */
import { expect } from "bun:test"
import { GlobalRegistrator } from "@happy-dom/global-registrator"

const g = globalThis as unknown as Record<PropertyKey, unknown> & { happyDOM?: { close: () => Promise<void> } }
let before: PropertyDescriptorMap | undefined

export function installDom(): void {
  before = Object.getOwnPropertyDescriptors(globalThis)
  GlobalRegistrator.register({ url: "http://localhost:3000/", width: 1024, height: 768 })
  g.IS_REACT_ACT_ENVIRONMENT = true
  // happy-dom implements `getAnimations()` (jsdom did not), so Base UI would keep a deselected tab, dialog or popover
  // mounted until its exit animation resolves; this switch makes it unmount at once, as under jsdom.
  g.BASE_UI_ANIMATIONS_DISABLED = true
  // jest-dom pulls in @testing-library/dom, whose `screen` is bound to `document` when first imported: so only now.
  // oxlint-disable-next-line typescript/no-require-imports -- an `import` would load it before the DOM exists
  expect.extend(require("@testing-library/jest-dom/matchers"))
}

/** Puts the globals back as bun had them: the plain-Node environment (synchronously, unlike `unregister()`). */
export function removeDom(): void {
  if (!before) return
  void g.happyDOM?.close()
  for (const key of Reflect.ownKeys(globalThis)) {
    if (!(key in before)) Reflect.deleteProperty(globalThis, key)
  }
  for (const key of Reflect.ownKeys(before)) {
    try {
      Object.defineProperty(globalThis, key, before[key as string])
    } catch {
      // a non-configurable global stays as it is
    }
  }
  before = undefined
}
