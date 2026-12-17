/** Replaces a global for one test and puts it back with `unstubAllGlobals()` (call it from `afterEach`). */
const saved = new Map<string, PropertyDescriptor | undefined>()

const getters: [object, PropertyKey, PropertyDescriptor | undefined][] = []

export function stubGlobal(name: string, value: unknown): void {
  if (!saved.has(name)) saved.set(name, Object.getOwnPropertyDescriptor(globalThis, name))
  Object.defineProperty(globalThis, name, { value, configurable: true, writable: true, enumerable: true })
}

export function unstubAllGlobals(): void {
  for (const [name, descriptor] of saved) {
    if (descriptor) Object.defineProperty(globalThis, name, descriptor)
    else delete (globalThis as Record<string, unknown>)[name]
  }
  saved.clear()
  for (const [target, prop, descriptor] of getters.splice(0).reverse()) {
    if (descriptor) Object.defineProperty(target, prop, descriptor)
    else delete (target as Record<PropertyKey, unknown>)[prop]
  }
}

/** Makes a read-only property (`document.visibilityState`, ...) return `get()` until `unstubAllGlobals()`. */
export function stubGetter(target: object, prop: PropertyKey, get: () => unknown): void {
  getters.push([target, prop, Object.getOwnPropertyDescriptor(target, prop)])
  Object.defineProperty(target, prop, { configurable: true, get })
}
