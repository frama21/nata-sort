/**
 * The `--i` index the `enter` class uses to stagger an element's rise-in.
 * @param i The element's position in the entrance order.
 * @returns A style object with the `--i` custom property.
 */
export const enterIndex = (i: number) => ({ "--i": i }) as React.CSSProperties
