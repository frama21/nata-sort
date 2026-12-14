import { version } from "../../../package.json"

/** Static application settings. The app reads no environment variables: it has no backend or secrets. */
export const appConfig = {
  name: "NATA",
  title: "NATA — Local Photo & Video Sorter",
  version,
  /** The source repository, opened from the start screen and Settings > About. */
  repoUrl: "https://github.com/frama21/nata-sort"
} as const
