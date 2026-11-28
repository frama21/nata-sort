import type { ReactNode } from "react"

/**
 * One section of a side panel (design-system/components/PanelSection). The panel is flat: its sections are
 * not cards, they are separated by a full-width 1 px line. The head has a 16 px muted icon, a 14 px title
 * in medium weight, an optional 12 px subtitle and an optional trailing item (a count, a percentage or one
 * small text button).
 * @param props The component props.
 * @param props.title The section title, sentence case.
 * @param props.icon The 16 px icon left of the title.
 * @param props.subtitle One line under the title.
 * @param props.trailing What sits at the right of the title.
 * @param props.children The section's content.
 * @returns The section.
 */
export const PanelSection = ({
  title,
  icon,
  subtitle,
  trailing,
  children
}: {
  title: string
  icon?: ReactNode
  subtitle?: ReactNode
  trailing?: ReactNode
  children?: ReactNode
}) => (
  <section
    data-slot="panel-section"
    aria-label={title}
    className="flex shrink-0 flex-col gap-2 px-4 py-3 not-first-of-type:border-t not-first-of-type:border-border"
  >
    <header className="flex min-h-10 items-center gap-2">
      {icon && (
        <span aria-hidden className="grid shrink-0 place-items-center text-muted-foreground [&>svg]:size-4">
          {icon}
        </span>
      )}
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="text-sm leading-5 font-medium">{title}</span>
        {subtitle && <span className="truncate text-xs leading-4 text-muted-foreground">{subtitle}</span>}
      </span>
      {trailing && <span className="inline-flex shrink-0 items-center">{trailing}</span>}
    </header>
    {children && <div>{children}</div>}
  </section>
)
