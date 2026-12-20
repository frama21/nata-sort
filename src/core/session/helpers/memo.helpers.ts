/**
 * Remembers the last result of a function by the identity of its arguments.
 * @param fn - A pure function.
 * @returns The same function, answering from memory while its arguments are the same objects.
 */
export const memoLast = <A extends readonly unknown[], R>(fn: (...args: A) => R): ((...args: A) => R) => {
  let last: { args: A; result: R } | undefined
  return (...args) => {
    if (last && last.args.every((a, i) => Object.is(a, args[i]))) return last.result
    last = { args, result: fn(...args) }
    return last.result
  }
}
