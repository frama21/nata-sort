import { render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { describe, expect, it, vi } from "bun:test"

import { ResumeProject } from "../../../components/ResumeProject"

describe("ResumeProject", () => {
  it("names the project and offers to resume or go back", async () => {
    const onResume = vi.fn()
    const onBack = vi.fn()
    render(<ResumeProject name="Holiday" busy={false} onResume={onResume} onBack={onBack} />)
    expect(screen.getByRole("heading", { name: "Holiday" })).toBeInTheDocument()
    await userEvent.click(screen.getByRole("button", { name: "Allow access and resume" }))
    expect(onResume).toHaveBeenCalledOnce()
    await userEvent.click(screen.getByRole("button", { name: "Back to projects" }))
    expect(onBack).toHaveBeenCalledOnce()
  })

  it("disables both actions while busy", () => {
    render(<ResumeProject name="Holiday" busy onResume={() => {}} onBack={() => {}} />)
    expect(screen.getByRole("button", { name: "Allow access and resume" })).toBeDisabled()
    expect(screen.getByRole("button", { name: "Back to projects" })).toBeDisabled()
  })
})
