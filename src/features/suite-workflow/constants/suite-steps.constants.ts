import type { SuiteStep } from "../types"

// The step number's circle takes the app's logo colour (design-system README, "Alur kerja suite"); the AI agent step has none.
// NATA and RONA link to their web apps; KALA is not out yet (design-system README, "Alur kerja suite", 2026-12-14).
export const SUITE_STEPS: readonly SuiteStep[] = [
  {
    name: "suite.name1",
    step: "suite.step1",
    dot: "bg-[var(--nata-accent)] text-[var(--on-nata-fill)]",
    url: "https://nata.frama.my.id"
  },
  {
    name: "suite.name2",
    step: "suite.step2",
    dot: "bg-[var(--rona-accent)] text-[var(--on-rona-fill)]",
    url: "https://rona.frama.my.id"
  },
  {
    name: "suite.name3",
    step: "suite.step3",
    dot: "bg-[var(--kala-accent)] text-[var(--on-kala-fill)]",
    soon: true
  },
  { name: "suite.name4", step: "suite.step4", dot: "bg-surface-hover text-foreground" }
]
