export interface UseViewerKeysOptions {
  currentIndex: number
  onNavigate: (direction: "next" | "prev") => void
  onAssign: (index: number, shortcut: string) => void
  onJumpUnsorted: () => void
  onUndo: () => void
}
