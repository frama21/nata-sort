import type { SVGProps } from "react"

// The catalog's flag icons (design-system/lib/icons.tsx: `flag`, `flag-check`, `flag-x`): an outlined flag is "no
// flag", a flag with a check is Picked and a flag with a cross is Rejected. They sit in the same order everywhere:
// Picked, No flag, Rejected.

const FLAG = "M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1z"
const POLE = "M4 22v-7"

const Flag = ({ children, ...props }: SVGProps<SVGSVGElement>) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth={2}
    strokeLinecap="round"
    strokeLinejoin="round"
    {...props}
  >
    <path d={FLAG} />
    <path d={POLE} />
    {children}
  </svg>
)

/** The outlined flag: no flag. */
export const FlagOutlineIcon = (props: SVGProps<SVGSVGElement>) => <Flag {...props} />

/** The flag with a check: Picked. */
export const FlagCheckIcon = (props: SVGProps<SVGSVGElement>) => (
  <Flag {...props}>
    <path d="m8.5 9 2.5 2.5 4.5-4.5" />
  </Flag>
)

/** The flag with a cross: Rejected. */
export const FlagXIcon = (props: SVGProps<SVGSVGElement>) => (
  <Flag {...props}>
    <path d="m9.5 6.5 5 5" />
    <path d="m14.5 6.5-5 5" />
  </Flag>
)
