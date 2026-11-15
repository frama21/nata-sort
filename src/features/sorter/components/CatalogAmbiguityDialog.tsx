import { useRef, type KeyboardEvent } from "react"
import { useTranslation } from "react-i18next"

import { Button } from "@/shared/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle
} from "@/shared/components/ui/dialog"
import { formatFileSize } from "@/features/media"
import type { Ambiguity } from "../utils/catalog-track.utils"

const MAX_PATH = 34

/** Shortens a long path in the middle, keeping the start and the file name. */
const middle = (path: string) =>
  path.length <= MAX_PATH ? path : `${path.slice(0, 12)}…${path.slice(path.length - (MAX_PATH - 13))}`

/**
 * Asks which file a catalog entry is, when several files share its fingerprint (design-system/foundations/
 * Katalog.mdx): one dialog for all such entries, one at a time. Choosing a file answers at once; "None of these"
 * leaves the entry missing; "Decide later" closes the dialog until the folder is opened again.
 * @param props The component props.
 * @param props.ambiguities The entries to ask about; the first is shown.
 * @param props.onResolve Called with the entry id and the chosen path, or null for none.
 * @param props.onLater Called when the user decides later (button, Escape or close).
 * @returns The dialog, closed while there is nothing to ask.
 */
export const CatalogAmbiguityDialog = ({
  ambiguities,
  onResolve,
  onLater
}: {
  ambiguities: readonly Ambiguity[]
  onResolve: (id: string, path: string | null) => void
  onLater: () => void
}) => {
  const { t, i18n } = useTranslation()
  const list = useRef<HTMLDivElement>(null)
  const current = ambiguities[0]

  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return
    const rows = [...(list.current?.querySelectorAll<HTMLElement>('[role="radio"]') ?? [])]
    const at = rows.indexOf(document.activeElement as HTMLElement)
    rows[(at + (e.key === "ArrowDown" ? 1 : rows.length - 1)) % rows.length]?.focus()
    e.preventDefault()
  }

  return (
    <Dialog open={Boolean(current)} onOpenChange={next => !next && onLater()}>
      <DialogContent>
        {current && (
          <>
            <DialogHeader>
              <DialogTitle>{t("catalog.ambiguousTitle", { path: current.path })}</DialogTitle>
              <DialogDescription>{t("catalog.ambiguousBody", { count: ambiguities.length })}</DialogDescription>
            </DialogHeader>
            <div
              ref={list}
              role="radiogroup"
              aria-label={t("catalog.ambiguousTitle", { path: current.path })}
              onKeyDown={onKeyDown}
              className="flex flex-col"
            >
              {current.candidates.map(c => (
                <button
                  key={c.path}
                  type="button"
                  role="radio"
                  aria-checked={false}
                  onClick={() => onResolve(current.id, c.path)}
                  className="focus-ring-inset flex h-10 items-center gap-3 rounded-md px-2 text-left transition-colors duration-(--dur-fast) hover:bg-surface-hover"
                >
                  <span aria-hidden className="size-4 shrink-0 rounded-full border border-border-strong" />
                  <span title={c.path} className="min-w-0 flex-1 truncate text-[13px]">
                    {middle(c.path)}
                  </span>
                  <span className="shrink-0 text-xs text-muted-foreground tabular-nums">
                    {formatFileSize(c.size)} · {new Date(c.modified).toLocaleDateString(i18n.language)}
                  </span>
                </button>
              ))}
            </div>
            <DialogFooter>
              <Button variant="text" onClick={onLater}>
                {t("catalog.later")}
              </Button>
              <Button onClick={() => onResolve(current.id, null)}>{t("catalog.none")}</Button>
            </DialogFooter>
          </>
        )}
      </DialogContent>
    </Dialog>
  )
}
