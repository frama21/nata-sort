# Feature: shortcuts-help

The keyboard shortcut guide of NATA, with no routes:

- **`ShortcutsList`:** the grouped guide shown in Settings > Shortcuts and opened with `?`: Sort, Rating and label,
  Navigate, Select photos, General (`buildShortcutGroups`).
- **`ShortcutHelp`:** the legend under the canvas (keyboard devices, 1080 px and up), three entries only: sort into a
  folder (1-9), previous or next (arrows), Undo (`buildLegendItems`). It can be hidden; the choice is remembered in `useShortcutHints` (`@/shared/stores/shortcut-hints.store`).

| | |
| --- | --- |
| **Routes** | none |
| **Public API** | `index.ts`: `ShortcutsList`, `ShortcutHelp` |
| **Depends on** | `@/shared` only (the `ShortcutHelp` primitive from `shared/components/ui/shortcut-help`, `useMediaQuery`, the hints store) |
| **Depended on by** | `settings` (`ShortcutsList`), `editor` (`ShortcutHelp`) |

The shortcut tables live in `helpers/` (pure functions of the translate function); the i18n keys are in `locales/`.

## Tests

```bash
bun test src/features/shortcuts-help
```

## Removing it

`settings` and `editor` import this module. Delete those imports first (the Shortcuts tab and the legend), then the
folder; its i18n keys (`shortcuts.*`, `shortcutHelp.*`) go with it.
