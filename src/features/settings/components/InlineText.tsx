import { Fragment } from "react"

import { inlineParts } from "../helpers"
import type { InlineTextProps } from "../types"

/**
 * A text with `code`, **bold** and [links](url) as React nodes; link targets are repo paths, so only the label is kept.
 * @param props The component props.
 * @param props.text The text with its markup.
 * @returns The nodes.
 */
export const InlineText = ({ text }: InlineTextProps) => (
  <>
    {inlineParts(text).map(({ key, part }) => {
      if (part.startsWith("`")) {
        return (
          <code key={key} className="rounded-xs bg-surface-hover px-1 py-0.5 font-mono text-xs text-foreground">
            {part.slice(1, -1)}
          </code>
        )
      }
      if (part.startsWith("**")) {
        return (
          <strong key={key} className="font-semibold text-foreground">
            <InlineText text={part.slice(2, -2)} />
          </strong>
        )
      }
      const link = /^\[([^\]]+)\]\(/.exec(part)
      return <Fragment key={key}>{link ? link[1] : part}</Fragment>
    })}
  </>
)
