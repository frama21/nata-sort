# Feature: settings

The top bar's help (?) and settings buttons (`HelpControl` and the settings button, both rendered by
`SettingsDialog`), and the Settings dialog they open (loaded on first open), with the tabs About (help topics, among them the open-source and DNG notice), Appearance
(language, theme, accent, Reduce animations, shortcut hints), Shortcuts (not on phones), MCP (`McpTab`: connect an AI
agent) and the changelog timeline. `HelpControl` is a menu (Show/Hide details, Keyboard shortcuts) below 1080 px with a
project open; on phones it is the Show/Hide details button, or absent without a project. The module also owns the
keyboard shortcuts that open the dialog: `?` (Shortcuts) and Ctrl/⌘+, (Settings).

| | |
| --- | --- |
| **Routes** | none |
| **Public API** | `index.ts`: `SettingsDialog` (rendered by `app/layouts/Navbar`) |
| **Depends on** | `shortcuts-help` (`ShortcutsList`), `suite-workflow` (`SuiteWorkflowDialog`, lazy), `@/core/db` (`DB_VERSION`), `@/shared` (stores, ui, `theme-provider`, `github-link`, `app-config`) |
| **Depended on by** | `app` (Navbar) |

Inside: `components/` (`SettingsDialog`, `HelpControl`, `SettingsPanel`, one component per tab, `ChangelogTimeline`
with `TimelineRow` and `InlineText`, `ConfigBlock`, `ConnectAgent`, `PortField`, `SettingRow`, `AboutRow`),
`helpers/` (`parseChangelog` and friends, `inlineParts` for the inline `code`, **bold** and links of the changelog,
MCP config snippets), `constants/` (including `ARROW_STEP`, the arrow-key step of the accent choice), `types/`,
`locales/`.

The open/tab state is `useSettingsDialog` in `@/shared/stores/settings-dialog.store` (the welcome screen opens Settings
too, and About opens the suite workflow). `SettingsPanel`, `ChangelogTimeline` and the suite dialog are loaded with `lazy(() => import(...))`, so keep them out of the
`components/index.ts` barrel or they land in the first download.

## Tests

```bash
bun test src/features/settings
```

## Removing it

`app/layouts/Navbar` renders `SettingsDialog`. Remove it there, then the folder, `useSettingsDialog` and the keys in
`locales/`.
