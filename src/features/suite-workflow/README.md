# Feature: suite-workflow

The "Suite workflow" dialog (design-system README, "Alur kerja suite"): the four steps of the suite (NATA, RONA, KALA,
an optional AI agent), with this app marked "You are here". Same content in the three apps.

| | |
| --- | --- |
| **Routes** | none |
| **Public API** | `index.ts`: `SuiteWorkflowDialog` (props `open`, `onOpenChange`) |
| **Depends on** | `@/shared` only (dialog, badge, button) |
| **Depended on by** | `settings` (opens it lazily from the "Suite workflow" button of Settings > About, state in `useSettingsDialog`) |

The steps (`SUITE_STEPS`) are data in `constants/suite-steps.constants.ts`: NATA and RONA are links to their web
apps, KALA carries a "Coming soon" badge; their text is in `locales/` (`suite.*`).

## Tests

```bash
bun test src/features/suite-workflow
```

## Removing it

`settings` lazy-loads this dialog. Remove that import and the "Suite workflow" button in Settings > About, then the
folder and the `suiteOpen` state of `useSettingsDialog`.
