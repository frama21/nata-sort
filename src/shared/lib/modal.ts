/** The attribute every modal dialog and sheet carries while it is open (see `shared/components/ui/dialog.tsx`). */
const MODAL_SELECTOR = '[data-modal="true"]'

/**
 * Whether a keyboard event comes from inside a modal layer. The sorter's single-key shortcuts must
 * stay quiet there. A docked, non-modal sheet (`data-modal="false"`) does not count, so sorting keeps
 * working while a work panel is on screen.
 * @param target The event target.
 * @returns `true` inside a modal dialog or sheet.
 */
export const isInsideModal = (target: EventTarget | null): boolean =>
  target instanceof Element && target.closest(MODAL_SELECTOR) !== null

/**
 * Whether any modal dialog or sheet is open right now.
 * @returns `true` while a `data-modal="true"` layer is in the document.
 */
export const isModalOpen = (): boolean => document.querySelector(MODAL_SELECTOR) !== null
