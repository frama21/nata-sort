/**
 * The n-th numbered variant of a file name: `name_n.ext` (a name with no extension, or only a leading dot, gets
 * `name_n`).
 * @param name The wanted file name.
 * @param n The number, from 1.
 * @returns The numbered name.
 */
export const numberedName = (name: string, n: number): string => {
  const dot = name.lastIndexOf(".")
  const base = dot > 0 ? name.slice(0, dot) : name
  const ext = dot > 0 ? name.slice(dot) : ""
  return `${base}_${n}${ext}`
}
