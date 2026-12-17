import { fireEvent, render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { describe, expect, it, vi } from "bun:test"

import { CatalogAmbiguityDialog } from "../../../components/CatalogAmbiguityDialog"
import type { Ambiguity } from "../../../utils/catalog-track.utils"

const cand = (path: string, size = 2048) => ({ path, size, modified: Date.UTC(2024, 0, 15, 12) })
const first: Ambiguity = {
  id: "a",
  path: "IMG_1.jpg",
  candidates: [cand("Keep/IMG_1.jpg"), cand("Old/IMG_1.jpg")]
}
const second: Ambiguity = { id: "b", path: "IMG_2.jpg", candidates: [cand("Keep/IMG_2.jpg")] }

const setup = (ambiguities: Ambiguity[] = [first]) => {
  const props = { onResolve: vi.fn(), onLater: vi.fn() }
  const view = render(<CatalogAmbiguityDialog ambiguities={ambiguities} {...props} />)
  return { props, view, user: userEvent.setup() }
}

describe("CatalogAmbiguityDialog", () => {
  it("renders nothing while there is nothing to ask", () => {
    setup([])
    expect(screen.queryByRole("dialog")).toBeNull()
  })

  it("asks about the first entry; 'Use this file' is off until a row is chosen", async () => {
    const { props, user } = setup([first, second])
    expect(await screen.findByRole("dialog")).toHaveTextContent("Which file is IMG_1.jpg?")
    expect(screen.getByRole("dialog")).toHaveTextContent("2 questions are waiting")
    const use = screen.getByRole("button", { name: "Use this file" })
    expect(use).toBeDisabled()
    const rows = screen.getAllByRole("radio")
    expect(rows.map(r => r.getAttribute("tabindex"))).toEqual(["0", "-1"])
    await user.click(rows[1])
    expect(rows[1]).toHaveAttribute("aria-checked", "true")
    expect(use).toBeEnabled()
    await user.click(use)
    expect(props.onResolve).toHaveBeenCalledWith("a", "Old/IMG_1.jpg")
  })

  it("Enter on the chosen row answers; Enter on another row does not", async () => {
    const { props, user } = setup()
    const rows = await screen.findAllByRole("radio")
    fireEvent.keyDown(rows[0], { key: "Enter" })
    expect(props.onResolve).not.toHaveBeenCalled()
    await user.click(rows[0])
    fireEvent.keyDown(rows[0], { key: "Enter" })
    expect(props.onResolve).toHaveBeenCalledWith("a", "Keep/IMG_1.jpg")
    fireEvent.keyDown(rows[0], { key: "a" })
    expect(props.onResolve).toHaveBeenCalledOnce()
  })

  it("the arrow keys move the focus between the rows, wrapping around", async () => {
    setup()
    const rows = await screen.findAllByRole("radio")
    rows[0].focus()
    fireEvent.keyDown(rows[0], { key: "ArrowDown" })
    expect(document.activeElement).toBe(rows[1])
    fireEvent.keyDown(rows[1], { key: "ArrowDown" })
    expect(document.activeElement).toBe(rows[0])
    fireEvent.keyDown(rows[0], { key: "ArrowUp" })
    expect(document.activeElement).toBe(rows[1])
    fireEvent.keyDown(rows[1], { key: "Home" })
    expect(document.activeElement).toBe(rows[1])
  })

  it("'None of these' answers with no path and 'Decide later' defers", async () => {
    const { props, user } = setup()
    await user.click(await screen.findByRole("button", { name: "None of these" }))
    expect(props.onResolve).toHaveBeenCalledWith("a", null)
    await user.click(screen.getByRole("button", { name: "Decide later" }))
    expect(props.onLater).toHaveBeenCalledOnce()
  })

  it("Escape decides later", async () => {
    const { props, user } = setup()
    await screen.findByRole("dialog")
    await user.keyboard("{Escape}")
    expect(props.onLater).toHaveBeenCalledOnce()
  })

  it("shortens a long path in the middle and keeps the full one as the title", async () => {
    const long = "Holiday/2024/August/Beach/Day-3/IMG_1234.jpg"
    setup([{ id: "a", path: "x", candidates: [cand(long), cand("Short/x.jpg")] }])
    const label = await screen.findByTitle(long)
    expect(label.textContent).toBe(`${long.slice(0, 12)}…${long.slice(long.length - 21)}`)
    expect(screen.getByTitle("Short/x.jpg").textContent).toBe("Short/x.jpg")
  })

  it("forgets the choice when the next entry comes up", async () => {
    const { props, view, user } = setup([first, second])
    await user.click((await screen.findAllByRole("radio"))[0])
    view.rerender(<CatalogAmbiguityDialog ambiguities={[second]} {...props} />)
    expect(screen.getByRole("radio")).toHaveAttribute("aria-checked", "false")
    expect(screen.getByRole("button", { name: "Use this file" })).toBeDisabled()
  })
})
