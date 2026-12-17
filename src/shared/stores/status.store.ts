import { create } from "zustand"

export type StatusType = "idle" | "loading" | "success" | "info" | "error"

/** How long a success message stays before it clears itself. */
export const SUCCESS_MS = 3000

export interface StatusItem {
  id: string
  type: StatusType
  message: string
  icon: "db" | "folder" | "file" | "save"
}

/**
 * Messages about file activity (sorting, undo, saving, reading a project) show in the activity
 * indicator (status bar, or top bar on narrow screens); everything else is a toast, and so is every
 * failure (design-system/components/StatusBar: failures use a danger Toast).
 * @param status A status item.
 * @returns True if it belongs to the activity indicator.
 */
export const isActivityStatus = (status: Pick<StatusItem, "icon" | "type">) =>
  (status.icon === "file" || status.icon === "db") && status.type !== "error"

interface StatusState {
  statuses: StatusItem[]
  addStatus: (status: Omit<StatusItem, "id">) => void
  /** Removes one status (a toast's dismiss button or its expiry timer). */
  dismissStatus: (id: string) => void
  /** Clears the transient "loading" toasts. Success toasts expire on their own; errors stay until dismissed. */
  clearStatus: () => void
}

export const useStatusStore = create<StatusState>((set, get) => ({
  statuses: [],

  addStatus: status => {
    const id = crypto.randomUUID()
    const activity = isActivityStatus(status)
    set(state => ({
      // A duplicate is shown once: the repeat replaces the earlier copy (and restarts its timer).
      statuses: [
        { ...status, id },
        ...state.statuses.filter(s => !(s.type === status.type && s.message === status.message))
      ].slice(0, 3)
    }))
    // Toasts expire in their component (paused on hover); activity messages have no component to do it.
    if (activity && status.type === "success") setTimeout(() => get().dismissStatus(id), SUCCESS_MS)
  },

  dismissStatus: id => set(state => ({ statuses: state.statuses.filter(s => s.id !== id) })),

  clearStatus: () =>
    set(state => ({
      statuses: state.statuses.filter(item => item.type !== "loading")
    }))
}))

// For code outside React components (services, utilities).
export const addStatus = (status: Omit<StatusItem, "id">) => {
  useStatusStore.getState().addStatus(status)
}

export const clearStatus = () => {
  useStatusStore.getState().clearStatus()
}
