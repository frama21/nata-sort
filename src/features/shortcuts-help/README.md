# Feature: shortcuts-help

The keyboard shortcut guide of NATA, with no routes:

- **`ShortcutsList`:** the grouped guide shown in Settings > Shortcuts and opened with `?`.
- **`ShortcutHelp`:** the legend of the most useful shortcuts under the canvas (desktop, 1080 px and up). It can be
  hidden; the choice is remembered in `useShortcutHints` (`@/shared/stores/shortcut-hints.store`).

| | |
| --- | --- |
| **Routes** | none |
| **Public API** | `index.ts`: `ShortcutsList`, `ShortcutHelp` |
| **Depends on** | `@/shared` only (the `ShortcutHelp` primitive, `useMediaQuery`, the hints store) |
| **Depended on by** | `settings` (`ShortcutsList`), `editor` (`ShortcutHelp`) |

The shortcut tables live in `helpers/` (pure functions of the translate function); the i18n keys are in `locales/`.

## Tests

```bash
bun test src/features/shortcuts-help
```

## Removing it

`settings` and `editor` import this module. Delete those imports first (the Shortcuts tab and the legend), then the
folder; its i18n keys (`shortcuts.*`, `shortcutHelp.*`) go with it.
