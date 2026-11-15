export interface CanvasGizmoProps {
  /** Jenis gizmo yang digambar di atas foto. */
  kind: "linear" | "radial" | "brush"
  /** Badge sudut saat memutar (radial). */
  angle?: number
}

/** Gizmo mask di atas foto (RONA): garis dan pegangan SVG, berwarna netral terang dengan bayangan tipis agar terbaca di foto apa pun. */
export function CanvasGizmo({ kind, angle }: CanvasGizmoProps) {
  return (
    <div className="cs-gizmo-stage">
      <svg className="cs-gizmo" viewBox="0 0 360 240" role="img" aria-label={`Gizmo ${kind}`}>
        {kind === "linear" && <>
          <line x1="40" y1="70" x2="320" y2="70" className="cs-gz-guide" />
          <line x1="40" y1="120" x2="320" y2="120" className="cs-gz-line" />
          <line x1="40" y1="170" x2="320" y2="170" className="cs-gz-guide" />
          <circle cx="180" cy="70" r="6" className="cs-gz-handle cs-gz-solid" />
          <circle cx="180" cy="170" r="6" className="cs-gz-handle" />
        </>}
        {kind === "radial" && <>
          <ellipse cx="180" cy="125" rx="110" ry="70" className="cs-gz-line" />
          <circle cx="180" cy="125" r="3" className="cs-gz-handle cs-gz-solid" />
          <circle cx="290" cy="125" r="6" className="cs-gz-handle" />
          <circle cx="180" cy="55" r="6" className="cs-gz-handle" />
          <circle cx="180" cy="33" r="6" className="cs-gz-handle cs-gz-rotate" />
        </>}
        {kind === "brush" && <>
          <circle cx="180" cy="120" r="40" className="cs-gz-line" />
          <circle cx="180" cy="120" r="26" className="cs-gz-guide" />
        </>}
      </svg>
      {angle != null && <span className="cs-gz-badge">{angle}°</span>}
    </div>
  )
}
