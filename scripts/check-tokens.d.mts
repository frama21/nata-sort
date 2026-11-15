export const EXCLUDED: RegExp[]
export function countLiterals(text: string): number
export function regressions(counts: Record<string, number>, baseline: Record<string, number>): string[]
