export interface WelcomeViewProps {
  isLoading: boolean
  onLoadDirectory: () => void
  onOpenRecent: (id: string) => void
  /** A folder was dropped on the target: the promise from `item.getAsFileSystemHandle()`. */
  onDropFolder: (handle: Promise<FileSystemHandle | null>) => void
}
