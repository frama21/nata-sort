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
import { formatDay, formatFileSize } from "@/features/media"
import { middle } from "./helpers"
import { useAmbiguityChoice } from "./hooks"
import type { CatalogAmbiguityDialogProps } from "./types"

/**
 * Asks which file a catalog entry is, when several files share its fingerprint (design-system/foundations/
 * Katalog.mdx): one dialog for all such entries, one at a time. A row only selects; "Use this file" answers (Enter
 * on a chosen row too); "None of these" leaves the entry missing; "Decide later" closes the dialog until the folder
 * is opened again.
 * @param props The component props.
 * @param props.ambiguities The entries to ask about; the first is shown.
 * @param props.onResolve Called with the entry id and the chosen path, or null for none.
 * @param props.onLater Called when the user decides later (button, Escape or close).
 * @returns The dialog, closed while there is nothing to ask.
 */
export const CatalogAmbiguityDialog = ({ ambiguities, onResolve, onLater }: CatalogAmbiguityDialogProps) => {
  const { t } = useTranslation()
  const current = ambiguities[0]
  const { list, picked, choose, onKeyDown } = useAmbiguityChoice(current)

  return (
    <Dialog open={Boolean(current)} onOpenChange={next => !next && onLater()}>
      <DialogContent closeButton={false}>
        {current && (
          <>
            <DialogHeader>
              <DialogTitle>{t("catalog.ambiguousTitle", { path: current.path })}</DialogTitle>
              <DialogDescription>{t("catalog.ambiguousBody", { count: ambiguities.length })}</DialogDescription>
            </DialogHeader>
            <div // NOSONAR: a radiogroup is a container; its radios are the focusable parts (roving tabindex)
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
                  aria-checked={picked === c.path}
                  tabIndex={picked === c.path || (!picked && c === current.candidates[0]) ? 0 : -1}
                  onClick={() => choose({ id: current.id, path: c.path })}
                  onKeyDown={e => {
                    if (e.key === "Enter" && picked === c.path) {
                      e.preventDefault()
                      onResolve(current.id, c.path)
                    }
                  }}
                  className="focus-ring-inset flex h-10 items-center gap-3 rounded-md px-2 text-left transition-colors duration-(--dur-fast) hover:bg-surface-hover"
                >
                  <span
                    aria-hidden
                    className="grid size-4 shrink-0 place-items-center rounded-full border border-border-strong"
                  >
                    {picked === c.path && <span className="size-2 rounded-full bg-accent" />}
                  </span>
                  <span title={c.path} className="min-w-0 flex-1 truncate text-[13px]">
                    {middle(c.path)}
                  </span>
                  <span className="flex shrink-0 gap-3 text-xs text-muted-foreground tabular-nums">
                    <span>{formatFileSize(c.size)}</span>
                    <span>{formatDay(c.modified)}</span>
                  </span>
                </button>
              ))}
            </div>
            <DialogFooter>
              <Button variant="text" onClick={onLater}>
                {t("catalog.later")}
              </Button>
              <Button onClick={() => onResolve(current.id, null)}>{t("catalog.none")}</Button>
              <Button
                variant="flat"
                color="accent"
                disabled={!picked}
                onClick={() => picked && onResolve(current.id, picked)}
              >
                {t("catalog.use")}
              </Button>
            </DialogFooter>
          </>
        )}
      </DialogContent>
    </Dialog>
  )
}
