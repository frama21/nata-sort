import type { PhotoFile } from "../../project/index.ts"

/** Something the session reports besides state: the platform does it (feedback, blob URLs). */
export type SessionEvent =
  | { type: "haptic"; kind: "success" | "error" }
  /** The preview URL of this photo is to be forgotten (it is made again on the next use). */
  | { type: "photoUrlDropped"; photo: PhotoFile }
  /** Every preview URL of the photos is to be revoked (a project closed or reloaded). */
  | { type: "photoUrlsCleared" }
  /** A URL a RAW decoder returned is no longer used: revoke it. */
  | { type: "urlRevoked"; url: string }
