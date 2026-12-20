import { afterEach, beforeEach, describe, expect, it, vi } from "bun:test"

import { deriveActivity } from "@/shared/lib/activity"
import {
  addStatus,
  isActivityStatus,
  SUCCESS_MS,
  useStatusStore,
  type StatusItem
} from "@/shared/stores/status.store"

const item = (type: StatusItem["type"], message: string, icon: StatusItem["icon"] = "file"): StatusItem => ({
  id: `${type}-${message}`,
  type,
  message,
  icon
})

describe("deriveActivity", () => {
  it("is idle 'saved' with no message when nothing is happening", () => {
    expect(deriveActivity([], 0, "Saving…")).toEqual({ phase: "saved", message: null })
  })

  it("shows the latest success as a transient saved message", () => {
    expect(deriveActivity([item("success", "a.jpg done")], 0, "Saving…")).toEqual({
      phase: "saved",
      message: "a.jpg done"
    })
  })

  it("prefers saving over a success and loading over saving", () => {
    const success = item("success", "ok")
    expect(deriveActivity([success], 1, "Saving…").phase).toBe("saving")
    expect(deriveActivity([item("loading", "Moving a.jpg…"), success], 1, "Saving…")).toEqual({
      phase: "loading",
      message: "Moving a.jpg…"
    })
  })

  it("ignores toast statuses (folder icon) and every failure: errors are danger toasts", () => {
    expect(deriveActivity([item("error", "Name too long", "folder")], 0, "Saving…").phase).toBe("saved")
    expect(deriveActivity([item("error", "Failed to save data")], 0, "Saving…").phase).toBe("saved")
    expect(isActivityStatus({ icon: "db", type: "loading" })).toBe(true)
    expect(isActivityStatus({ icon: "db", type: "error" })).toBe(false)
    expect(isActivityStatus({ icon: "folder", type: "success" })).toBe(false)
  })
})

describe("status store activity rules", () => {
  beforeEach(() => {
    vi.useFakeTimers()
    useStatusStore.setState({ statuses: [] })
  })
  afterEach(() => vi.useRealTimers())

  it("expires an activity success after SUCCESS_MS but keeps a toast success for its component", () => {
    addStatus({ type: "success", message: "a done", icon: "file" })
    addStatus({ type: "success", message: "folder made", icon: "folder" })
    vi.advanceTimersByTime(SUCCESS_MS + 1)
    expect(useStatusStore.getState().statuses.map(s => s.message)).toEqual(["folder made"])
  })

  it("keeps an error until it is dismissed, however much activity follows", () => {
    addStatus({ type: "error", message: "save failed", icon: "db" })
    addStatus({ type: "loading", message: "Moving…", icon: "file" })
    addStatus({ type: "success", message: "rebuilt", icon: "db" })
    expect(useStatusStore.getState().statuses.map(s => s.message)).toEqual(["rebuilt", "Moving…", "save failed"])
  })
})
