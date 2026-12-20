import {
  useEffect,
  useId,
  useRef,
  useState,
  type ComponentProps,
  type CSSProperties,
  type KeyboardEvent,
  type PointerEvent
} from "react"
import { CircleAlert, Pipette } from "lucide-react"
import { useTranslation } from "react-i18next"

import { Button } from "@/shared/components/ui/button"
import { cn } from "@/shared/lib/utils"
import { hexToHsv, hsvToHex, isHexColor, parseHex, rgbToHex, type HexColor, type Hsv } from "@/core/project"

// design-system/components/ColorPicker: the custom colour card (saturation and brightness area, hue rail, preview
// chip, hex field, eyedropper). The owner places the card; there is no popover in it. The result is always a
// canonical `#rrggbb`.

export interface ColorPickerProps {
  /** Accessible name of the group, e.g. "Custom color". */
  label: string
  /** The colour now, canonical `#rrggbb`. The first value read is the "starting colour" (left half of the chip). */
  value: HexColor
  /** Live while dragging or typing (a preview). Do not save from here. */
  onChange?: (hex: HexColor) => void
  /** Once per action: pointer release, Enter, an eyedropper result, the chip's start half, or blur after keys. Save from here. */
  onCommit: (hex: HexColor) => void
  /** Escape. The owner restores the starting colour. The event is stopped and `defaultPrevented`. */
  onCancel?: () => void
  /** Extra classes for the card (`border-0 bg-transparent p-0` when the owner draws the card itself). */
  className?: string
}

type EyeDropperCtor = new () => { open(): Promise<{ sRGBHex: string }> }

// Built, not written as a literal: colours in components come from tokens (check:contrast); this is data.
const FALLBACK = rgbToHex({ r: 0, g: 0, b: 0 })

const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n))
const round2 = (n: number) => Math.round(n * 100) / 100
const pct = (n: number) => Math.round(n * 100)

/** Hex as HSV; grey and black have no hue, so the old hue is kept and the slider does not jump to 0. */
const fromHex = (hex: HexColor, hue: number): Hsv => {
  const n = hexToHsv(hex)
  return n.s === 0 || n.v === 0 ? { ...n, h: hue } : n
}

/**
 * A box dragged with pointer capture: `onMove` gets the position 0..1 on both axes, `onEnd` is called once when the
 * drag ends (release, cancel and lost capture are one path: exactly one commit).
 */
const Drag = ({
  onMove,
  onEnd,
  ...props
}: Omit<ComponentProps<"div">, "onPointerDown" | "onPointerMove" | "onPointerUp" | "onLostPointerCapture"> & {
  onMove: (x: number, y: number) => void
  onEnd: () => void
}) => {
  const at = (e: PointerEvent<HTMLDivElement>) => {
    const r = e.currentTarget.getBoundingClientRect()
    onMove(clamp((e.clientX - r.left) / r.width, 0, 1), clamp((e.clientY - r.top) / r.height, 0, 1))
  }
  return (
    <div
      {...props}
      onPointerDown={e => {
        if (e.button !== 0) return
        e.currentTarget.setPointerCapture(e.pointerId)
        at(e)
      }}
      onPointerMove={e => {
        if (e.currentTarget.hasPointerCapture(e.pointerId)) at(e)
      }}
      onPointerUp={e => {
        if (!e.currentTarget.hasPointerCapture(e.pointerId)) return
        at(e)
        e.currentTarget.releasePointerCapture(e.pointerId)
      }}
      onLostPointerCapture={onEnd}
    />
  )
}

const THUMB = "cp-thumb pointer-events-none absolute box-border size-(--cp-thumb) -translate-1/2 rounded-full"

/**
 * The custom colour picker card. Controlled by its owner.
 * @param props The component props.
 * @returns The card.
 */
export const ColorPicker = ({ label, value, onChange, onCommit, onCancel, className }: ColorPickerProps) => {
  const { t } = useTranslation()
  const initial = isHexColor(value) ? value : FALLBACK
  const [start] = useState(initial)
  const [hsv, setHsv] = useState(() => hexToHsv(initial))
  const [seen, setSeen] = useState(initial)
  // The text being typed; null shows the current hex.
  const [text, setText] = useState<string | null>(null)
  const [tried, setTried] = useState(false)
  const [canPipette] = useState(() => "EyeDropper" in window)
  const cur = useRef(hsv)
  const dirty = useRef(false)
  const errId = useId()
  const hex = hsvToHex(hsv)

  // The owner changed `value` from outside: follow it.
  if (initial !== seen) {
    setSeen(initial)
    if (initial !== hex) setHsv(fromHex(initial, hsv.h))
  }
  useEffect(() => {
    cur.current = hsv
  })

  const apply = (next: Hsv) => {
    const was = hsvToHex(cur.current)
    cur.current = next
    setHsv(next)
    const now = hsvToHex(next)
    if (now !== was) onChange?.(now)
  }
  const change = (next: Hsv) => {
    setText(null)
    apply(next)
  }
  const commit = (h: HexColor = hsvToHex(cur.current)) => {
    dirty.current = false
    onCommit(h)
  }
  const key = (next: Hsv) => {
    dirty.current = true
    change(next)
  }

  const onAreaKey = (e: KeyboardEvent<HTMLDivElement>) => {
    const { s, v } = cur.current
    const d = e.shiftKey ? 0.1 : 0.01
    const to: Record<string, [number, number]> = {
      ArrowLeft: [s - d, v],
      ArrowRight: [s + d, v],
      ArrowUp: [s, v + d],
      ArrowDown: [s, v - d],
      PageUp: [s, v + 0.1],
      PageDown: [s, v - 0.1],
      Home: [0, v],
      End: [1, v]
    }
    if (e.key === "Enter") commit()
    else if (to[e.key])
      key({ ...cur.current, s: clamp(round2(to[e.key][0]), 0, 1), v: clamp(round2(to[e.key][1]), 0, 1) })
    else return
    e.preventDefault()
  }
  const onHueKey = (e: KeyboardEvent<HTMLDivElement>) => {
    const h = cur.current.h
    const d = e.shiftKey ? 10 : 1
    const to: Record<string, number> = {
      ArrowRight: h + d,
      ArrowUp: h + d,
      ArrowLeft: h - d,
      ArrowDown: h - d,
      PageUp: h + 10,
      PageDown: h - 10,
      Home: 0,
      End: 360
    }
    if (e.key === "Enter") commit()
    else if (to[e.key] !== undefined) key({ ...cur.current, h: clamp(Math.round(to[e.key]), 0, 360) })
    else return
    e.preventDefault()
  }

  const typed = (value: string) => {
    setText(value)
    setTried(false)
    const parsed = parseHex(value)
    if (parsed) apply(fromHex(parsed, cur.current.h))
  }
  const digits = (text ?? "").trim().replace(/^#/, "")
  // Half-typed hex ("#ab") is not an error; it is one with a non-hex character, more than 6 digits, or Enter on it.
  const invalid = text !== null && !parseHex(text) && (tried || !/^[0-9a-f]*$/i.test(digits) || digits.length > 6)

  const pipette = async () => {
    try {
      const r = await new (window as unknown as { EyeDropper: EyeDropperCtor }).EyeDropper().open()
      const parsed = parseHex(r.sRGBHex)
      if (parsed) {
        change(fromHex(parsed, cur.current.h))
        commit(parsed)
      }
    } catch {
      /* the user cancelled the eyedropper */
    }
  }
  const back = () => {
    change(fromHex(start, cur.current.h))
    commit(start)
  }

  return (
    <fieldset // NOSONAR: the Escape handler only catches keys that bubble up from the focusable controls inside
      aria-label={label}
      data-slot="color-picker"
      style={{ "--cp-h": hsv.h } as CSSProperties}
      className={cn(
        "m-0 box-border flex w-58 min-w-0 flex-col gap-3 rounded-md border border-border bg-surface-raised p-3 text-foreground [--cp-ctl:32px] [--cp-hue-hit:20px] [--cp-thumb:16px] pointer-coarse:[--cp-ctl:44px] pointer-coarse:[--cp-hue-hit:44px] pointer-coarse:[--cp-thumb:24px]",
        className
      )}
      onKeyDown={e => {
        if (e.key !== "Escape" || !onCancel) return
        e.preventDefault()
        e.stopPropagation()
        onCancel()
      }}
    >
      <Drag
        onMove={(x, y) => change({ ...cur.current, s: x, v: 1 - y })}
        onEnd={() => commit()}
        role="slider"
        tabIndex={0}
        aria-label={t("colorPicker.area")}
        aria-roledescription={t("colorPicker.areaRole")}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={pct(hsv.s)}
        aria-valuetext={t("colorPicker.areaValue", { s: pct(hsv.s), v: pct(hsv.v) })}
        className="cp-area focus-ring relative h-33 cursor-crosshair touch-none rounded-sm shadow-[inset_0_0_0_1px_var(--border)] select-none"
        onKeyDown={onAreaKey}
        onBlur={() => {
          if (dirty.current) commit()
        }}
      >
        <span
          className={THUMB}
          style={{ left: `${hsv.s * 100}%`, top: `${(1 - hsv.v) * 100}%`, background: hex }}
        />
      </Drag>
      <Drag
        onMove={x => change({ ...cur.current, h: x * 360 })}
        onEnd={() => commit()}
        role="slider"
        tabIndex={0}
        aria-label={t("colorPicker.hue")}
        aria-valuemin={0}
        aria-valuemax={360}
        aria-valuenow={Math.round(hsv.h)}
        aria-valuetext={`${Math.round(hsv.h)}°`}
        aria-orientation="horizontal"
        className="group/hue relative h-(--cp-hue-hit) cursor-pointer touch-none outline-none select-none"
        onKeyDown={onHueKey}
        onBlur={() => {
          if (dirty.current) commit()
        }}
      >
        <span className="cp-rail absolute inset-x-0 top-1/2 -mt-1.5 h-3 rounded-md shadow-[inset_0_0_0_1px_var(--border)] group-focus-visible/hue:shadow-[0_0_0_2px_var(--focus-inner),0_0_0_4px_var(--focus-outer)]" />
        <span
          className={cn(THUMB, "top-1/2")}
          style={{ left: `${(hsv.h / 360) * 100}%`, background: hsvToHex({ h: hsv.h, s: 1, v: 1 }) }}
        />
      </Drag>
      <div>
        <div className="flex items-center gap-2">
          <fieldset
            aria-label={t("colorPicker.chip", { start, hex })}
            className="relative m-0 grid h-(--cp-ctl) min-w-0 border-0 p-0 w-[calc(var(--cp-ctl)*1.25)] shrink-0 grid-cols-2 overflow-hidden rounded-sm after:pointer-events-none after:absolute after:inset-0 after:rounded-[inherit] after:shadow-[inset_0_0_0_1px_var(--border-strong)] after:content-['']"
          >
            <button
              type="button"
              className="focus-ring-inset cursor-pointer border-0 p-0 aria-disabled:cursor-default"
              style={{ background: start }}
              aria-label={t("colorPicker.reset", { start })}
              aria-disabled={start === hex}
              onClick={() => {
                if (start !== hex) back()
              }}
            />
            <span style={{ background: hex }} />
          </fieldset>
          <input
            value={text ?? hex}
            aria-label={t("colorPicker.hex")}
            aria-invalid={invalid || undefined}
            aria-describedby={invalid ? errId : undefined}
            spellCheck={false}
            autoComplete="off"
            autoCapitalize="off"
            placeholder="#RRGGBB"
            className="box-border h-(--cp-ctl) min-w-0 flex-1 rounded-none border-0 border-b border-border-strong bg-transparent px-1 font-mono text-[13px] leading-[18px] text-foreground outline-none placeholder:text-muted-foreground aria-invalid:border-b-2 aria-invalid:border-destructive focus-ring focus-visible:rounded-xs"
            onChange={e => typed(e.target.value)}
            onKeyDown={e => {
              if (e.key !== "Enter") return
              e.preventDefault()
              const parsed = parseHex(text ?? hex)
              if (parsed) {
                setText(null)
                commit(parsed)
              } else setTried(true)
            }}
            onBlur={() => {
              setText(null)
              setTried(false)
            }}
          />
          {canPipette && (
            <Button icon label={t("colorPicker.eyedropper")} variant="text" size="small" onClick={pipette}>
              <Pipette />
            </Button>
          )}
        </div>
        <div aria-live="polite">
          {invalid && (
            <span id={errId} className="mt-1 flex items-center gap-1 text-xs leading-4 text-destructive">
              <CircleAlert aria-hidden className="size-4" />
              {t("colorPicker.invalid")}
            </span>
          )}
        </div>
      </div>
    </fieldset>
  )
}

/**
 * A `ColorPicker` that keeps the book of commits (design-system SwatchPicker's `CustomPane`): `onCommit` is called
 * for every commit, and once more when the owner unmounts it with a colour that was never committed (an outside
 * click, the Back button). Escape forgets the uncommitted colour before it calls `onCancel`.
 * @param props The component props.
 * @param props.label Accessible name of the card.
 * @param props.start The colour the picker opens with.
 * @param props.onLive Called with every preview colour (the owner's cell may follow it).
 * @param props.onCommit Called with a colour to save.
 * @param props.onCancel Escape: the owner restores what it had and closes.
 * @param props.className Extra classes for the card.
 * @returns The card.
 */
export const CustomColorPane = ({
  label,
  start,
  onLive,
  onCommit,
  onCancel,
  className
}: {
  label: string
  start: HexColor
  onLive?: (hex: HexColor) => void
  onCommit: (hex: HexColor) => void
  onCancel: () => void
  className?: string
}) => {
  const [live, setLive] = useState(start)
  const liveRef = useRef(start)
  const doneRef = useRef(start)
  const commitRef = useRef(onCommit)
  useEffect(() => {
    commitRef.current = onCommit
  })
  useEffect(
    () => () => {
      if (liveRef.current !== doneRef.current) commitRef.current(liveRef.current)
    },
    []
  )
  return (
    <ColorPicker
      label={label}
      value={live}
      className={className}
      onChange={hex => {
        liveRef.current = hex
        setLive(hex)
        onLive?.(hex)
      }}
      onCommit={hex => {
        liveRef.current = doneRef.current = hex
        setLive(hex)
        onCommit(hex)
      }}
      onCancel={() => {
        liveRef.current = doneRef.current
        onCancel()
      }}
    />
  )
}
