export interface ResumeProjectProps {
  /** The project folder's name, from the recent list. */
  name: string
  busy: boolean
  onResume: () => void
  onBack: () => void
}
