import { useEffect, useRef } from "react"

import { t } from "@/shared/i18n"
import { useMcpStore } from "@/shared/stores/mcp.store"
import { addStatus } from "@/shared/stores/status.store"

import type { BridgeHandle } from "../mcp/bridge.client"
import type { FileSystemHook } from "../hooks/useFileSystem"

/**
 * The Claude Code bridge (Settings > Claude Code). Renders nothing. While the switch is off it does nothing at all:
 * the bridge code is not even downloaded and no connection is opened.
 * @param props The component props.
 * @param props.fs The sorter session the bridge acts on.
 * @returns Nothing.
 */
export const ClaudeBridge = ({ fs }: { fs: FileSystemHook }) => {
  const enabled = useMcpStore(s => s.enabled)
  const port = useMcpStore(s => s.port)
  const setStatus = useMcpStore(s => s.setStatus)
  const fsRef = useRef(fs)
  useEffect(() => {
    fsRef.current = fs
  })
  const bridge = useRef<BridgeHandle | null>(null)

  useEffect(() => {
    if (!enabled) return
    let cancelled = false
    let handle: BridgeHandle | null = null
    void import("../mcp/bridge.client").then(m => {
      if (cancelled) return
      handle = m.startBridge({
        port,
        host: () => fsRef.current,
        root: () => fsRef.current.getRootHandle(),
        onStatus: setStatus,
        onConnected: () => addStatus({ type: "info", message: t("toast.claudeConnected"), icon: "folder" }),
        onDisconnected: () => addStatus({ type: "info", message: t("toast.claudeDisconnected"), icon: "folder" })
      })
      bridge.current = handle
    })
    return () => {
      cancelled = true
      handle?.stop()
      bridge.current = null
      setStatus("off")
    }
  }, [enabled, port, setStatus])

  // The server learns which project is open (and when it changes or closes).
  const projectKey = `${fs.projectId ?? ""}|${fs.projectName ?? ""}`
  useEffect(() => {
    bridge.current?.hello()
  }, [projectKey])

  return null
}
