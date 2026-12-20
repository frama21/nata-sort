/** One step of the suite workflow: the keys of its name and description, its number's colour, and its link. */
export interface SuiteStep {
  name: string
  step: string
  dot: string
  url?: string
  soon?: boolean
}

/** Props of the dialog. */
export interface SuiteWorkflowDialogProps {
  /** Whether the dialog is shown. */
  open: boolean
  /** Called when it opens or closes. */
  onOpenChange: (open: boolean) => void
}
