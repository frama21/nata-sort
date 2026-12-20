import "@/test/node-env"
import { describe, expect, it } from "bun:test"

import { createStore } from "../../../helpers/store.helpers"

const tick = () => new Promise<void>(resolve => queueMicrotask(resolve))

describe("session store", () => {
  it("keeps immutable state and tells the listeners once per tick, however many changes there were", async () => {
    const store = createStore({ a: 1, b: 1 })
    const first = store.get()
    let calls = 0
    const stop = store.subscribe(() => calls++)
    store.set({ a: 2 })
    store.set(s => ({ b: s.a + 1 }))
    expect(store.get()).toEqual({ a: 2, b: 3 })
    expect(first).toEqual({ a: 1, b: 1 })
    expect(calls).toBe(0)
    await tick()
    expect(calls).toBe(1)
    stop()
    store.set({ a: 5 })
    await tick()
    expect(calls).toBe(1)
  })

  it("drops a change that changes nothing", async () => {
    const store = createStore({ a: 1 })
    const before = store.get()
    let calls = 0
    store.subscribe(() => calls++)
    store.set({ a: 1 })
    store.set({})
    await tick()
    expect(store.get()).toBe(before)
    expect(calls).toBe(0)
  })

  it("flushes now when asked, and does nothing when nothing is pending", async () => {
    const store = createStore({ a: 1 })
    let calls = 0
    store.subscribe(() => calls++)
    store.flush()
    expect(calls).toBe(0)
    store.set({ a: 2 })
    store.flush()
    expect(calls).toBe(1)
    await tick()
    expect(calls).toBe(1)
  })

  it("runs a watcher after a flush when what it depends on changed, with the cleanup of its last run first", async () => {
    const store = createStore({ a: 1, b: 1 })
    const log: string[] = []
    store.watch(
      s => [s.a],
      s => {
        log.push(`run ${s.a}`)
        return () => log.push(`clean ${s.a}`)
      }
    )
    store.set({ b: 2 }) // not a dependency
    await tick()
    expect(log).toEqual([])
    store.set({ a: 2 })
    store.set({ a: 3 })
    await tick()
    expect(log).toEqual(["run 3"])
    store.set({ a: 4 })
    await tick()
    expect(log).toEqual(["run 3", "clean 3", "run 4"])
    store.dispose()
    store.dispose()
    expect(log).toEqual(["run 3", "clean 3", "run 4", "clean 4"])
  })

  it("lets a watcher without a cleanup run again, and one that changes state cause another flush", async () => {
    const store = createStore({ a: 0, doubled: 0 })
    let runs = 0
    store.watch(
      s => [s.a],
      s => {
        runs++
        store.set({ doubled: s.a * 2 })
      }
    )
    store.set({ a: 1 })
    await tick()
    await tick()
    expect(store.get().doubled).toBe(2)
    expect(runs).toBe(1)
    store.set({ a: 2 })
    await tick()
    expect(runs).toBe(2)
  })

  it("settles what a watcher sets before it tells the listeners, once", async () => {
    const store = createStore({ a: 0, doubled: 0 })
    store.watch(
      s => [s.a],
      s => store.set({ doubled: s.a * 2 })
    )
    let calls = 0
    let seen = -1
    store.subscribe(() => {
      calls++
      seen = store.get().doubled
    })
    store.set({ a: 3 })
    await tick()
    await tick()
    expect(calls).toBe(1)
    expect(seen).toBe(6)
  })
})
