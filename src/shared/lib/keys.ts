const isMac = () => typeof navigator !== "undefined" && /Mac|iPhone|iPad/.test(navigator.platform)

/**
 * A key as it is shown to the user: `"Mod"` is Ctrl on Windows/Linux and ⌘ on a Mac.
 * @param key A key name such as "Mod", "Shift" or "Z".
 * @returns The name to display.
 */
export const keyName = (key: string) => {
  if (key !== "Mod") return key
  return isMac() ? "⌘" : "Ctrl"
}

/**
 * Keys pressed together, as one Kbd label: `["Mod", "Z"]` → "Ctrl Z" (or "⌘ Z").
 * @param keys The keys in order.
 * @returns The label.
 */
export const keyCombo = (keys: string[]) => keys.map(keyName).join(" ")
