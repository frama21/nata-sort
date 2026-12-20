/**
 * The classes that tell a filter chip on from off.
 * @param on Whether the chip is on.
 * @returns The border, background and text classes.
 */
export const chipTone = (on: boolean) =>
  on ? "border-(--accent-strong) bg-accent-soft text-foreground" : "border-border bg-surface text-muted-foreground"
