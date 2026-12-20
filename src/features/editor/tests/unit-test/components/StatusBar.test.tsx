import { act, render, screen } from "@testing-library/react"
import { describe, expect, it } from "bun:test"

import { useStatusStore } from "@/shared/stores/status.store"
import { StatusBar } from "../../../components/EditorView/components"

describe("StatusBar", () => {
  it("shows 'Saved' when idle, the counts, and the selection only when there is one", () => {
    const { rerender } = render(<StatusBar total={10} unsorted={4} selected={0} />)
    expect(screen.getByRole("group", { name: "Saved" })).toBeInTheDocument()
    expect(screen.getByText("10 photos")).toBeInTheDocument()
    expect(screen.getByText("4 left")).toBeInTheDocument()
    expect(screen.queryByText("3 selected")).toBeNull()
    rerender(<StatusBar total={10} unsorted={4} selected={3} />)
    expect(screen.getByText("3 selected")).toBeInTheDocument()
  })

  it("shows what is happening while a file activity runs", () => {
    render(<StatusBar total={1} unsorted={1} selected={0} />)
    act(() => useStatusStore.getState().addStatus({ type: "loading", message: "Reading folder", icon: "folder" }))
    act(() => useStatusStore.getState().addStatus({ type: "loading", message: "Copying photo", icon: "file" }))
    expect(screen.getByRole("group", { name: "Copying photo" })).toBeInTheDocument()
    act(() => useStatusStore.setState({ statuses: [] }))
  })
})
