# Feature: settings

The top bar's help (?) and settings buttons, and the Settings dialog they open (loaded on first open): About,
Appearance (language, theme, accent, Reduce animations, shortcut hints), Shortcuts, MCP (connect an AI agent) and the
changelog timeline. It also owns the keyboard shortcuts that open it: `?` (Shortcuts) and Ctrl/⌘+, (Settings).

| | |
| --- | --- |
| **Routes** | none |
| **Public API** | `index.ts`: `SettingsDialog` (rendered by `app/layouts/Navbar`) |
| **Depends on** | `shortcuts-help` (`ShortcutsList`), `suite-workflow` (`SuiteWorkflowDialog`, lazy), `@/core/db` (`DB_VERSION`), `@/shared` (stores, ui, `theme-provider`, `github-link`, `app-config`) |
| **Depended on by** | `app` (Navbar) |

The open/tab state is `useSettingsDialog` in `@/shared/stores/settings-dialog.store` (the welcome screen opens Settings
too). `SettingsPanel` and `ChangelogTimeline` are loaded with `lazy(() => import(...))`, so keep them out of the
`components/index.ts` barrel or they land in the first download.

## Tests

```bash
bun test src/features/settings
```

## Removing it

`app/layouts/Navbar` renders `SettingsDialog`. Remove it there, then the folder, `useSettingsDialog` and the keys in
`locales/`.
