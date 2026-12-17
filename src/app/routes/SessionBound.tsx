import type { ComponentType } from "react"

import type { FileSystemHook } from "@/features/sorter/types/file-system.types"
import { useSessionFacade } from "../binding/useSessionFacade"

/** A page that takes the open project (a route with `session: true`). */
export type SessionPage = ComponentType<{ session: FileSystemHook }>

/** Opens the session of the page it wraps: one per mount, disposed on unmount. */
export const SessionBound = ({ Page }: { Page: SessionPage }) => <Page session={useSessionFacade()} />
