export interface RenameProjectDialogProps {
  /** The project's current name, or null when the dialog is closed. */
  name: string | null
  /** Called with the new name (Rename or Enter); not called for an empty or unchanged name. */
  onRename: (name: string) => void
  /** Called when the dialog closes (Cancel, Escape, Rename). */
  onClose: () => void
}
