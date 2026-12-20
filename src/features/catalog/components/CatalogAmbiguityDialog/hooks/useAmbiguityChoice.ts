import { useRef, useState, type KeyboardEvent } from "react"

import type { Ambiguity } from "@/core/catalog"

/**
 * The choice state of the ambiguity dialog: the candidate picked for the entry being asked about (reset when the
 * next entry comes up) and the arrow-key focus movement between the candidate rows.
 * @param current The entry being asked about, if any.
 * @returns The list ref, the picked path, a setter for it, and the key handler of the list.
 */
export const useAmbiguityChoice = (current: Ambiguity | undefined) => {
  const list = useRef<HTMLDivElement>(null)
  const [chosen, setChosen] = useState<{ id: string; path: string } | null>(null)
  const picked = chosen && chosen.id === current?.id ? chosen.path : null

  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return
    const rows = [...(list.current?.querySelectorAll<HTMLElement>('[role="radio"]') ?? [])]
    const at = rows.indexOf(document.activeElement as HTMLElement)
    rows[(at + (e.key === "ArrowDown" ? 1 : rows.length - 1)) % rows.length]?.focus()
    e.preventDefault()
  }

  return { list, picked, choose: setChosen, onKeyDown }
}
