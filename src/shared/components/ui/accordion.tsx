import { ChevronDownIcon } from "lucide-react"
import { useId, useState, type ReactNode } from "react"

import { cn } from "@/shared/lib/utils"

/**
 * A section that folds (design-system/components/Accordion): a flat 40 px head with a chevron on the left (facing
 * right when closed, down when open), a 14 px title and, while closed, a 13 px muted summary on the right. Sections
 * are separated by a 1 px line. `flush` drops the 16 px side padding where the section already sits inside padded
 * content (Settings > MCP).
 * @param props The component props.
 * @param props.title The section title.
 * @param props.summary What sits right of the title while closed.
 * @param props.defaultOpen Open on first render.
 * @param props.flush No side padding.
 * @param props.children The section's content.
 * @returns The section.
 */
export const AccordionSection = ({
  title,
  summary,
  defaultOpen = false,
  flush = false,
  children
}: {
  title: string
  summary?: ReactNode
  defaultOpen?: boolean
  flush?: boolean
  children?: ReactNode
}) => {
  const [open, setOpen] = useState(defaultOpen)
  const id = useId()
  return (
    <section data-slot="accordion-section" data-open={open} className="[&+&]:border-t [&+&]:border-border">
      <button
        type="button"
        aria-expanded={open}
        aria-controls={id}
        onClick={() => setOpen(!open)}
        className={cn(
          "flex h-10 w-full min-w-0 items-center gap-2 text-left text-foreground focus-ring-inset",
          flush ? "px-0" : "pr-2 pl-4"
        )}
      >
        <ChevronDownIcon
          aria-hidden
          className={cn(
            "size-4 shrink-0 text-muted-foreground transition-transform ease-(--ease-out) [transition-duration:calc(180ms*var(--motion))]",
            !open && "-rotate-90"
          )}
        />
        <span className="text-sm leading-5 font-medium">{title}</span>
        {!open && summary && (
          <span className="ml-auto truncate text-[13px] text-muted-foreground tabular-nums">{summary}</span>
        )}
      </button>
      <div id={id} hidden={!open} className={cn("flex flex-col gap-2 pb-3", !flush && "px-4")}>
        {children}
      </div>
    </section>
  )
}
