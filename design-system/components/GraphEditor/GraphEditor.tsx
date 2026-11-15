export interface GraphEditorProps {
  /** `curve` kurva nada (Graphs), `speed` kurva kecepatan (beat), `wheel` roda warna, `scope` histogram/waveform. */
  kind: "curve" | "speed" | "wheel" | "scope"
}

/** Editor grafis di panel efek KALA. Gambar milik app; panduan menetapkan bingkai, garis, pegangan, dan target sentuh. */
export function GraphEditor({ kind }: GraphEditorProps) {
  if (kind === "wheel") return (
    <div className="cs-wheel" role="img" aria-label="Colour wheel of the shadows: press and drag to pick a tint">
      <span className="cs-wheel-puck" style={{ left: "62%", top: "40%" }} />
    </div>
  )
  if (kind === "scope") return (
    <svg className="cs-graph cs-graph-scope" viewBox="0 0 512 128" role="img" aria-label="Histogram">
      <path d="M0 128 C60 120 90 40 150 60 S260 10 320 70 S440 110 512 128 Z" className="cs-graph-fill" />
    </svg>
  )
  if (kind === "speed") return (
    <svg className="cs-graph cs-graph-speed" viewBox="0 0 320 136" role="group" aria-label="Speed curve">
      {[34, 68, 102].map((y) => <line key={y} x1="0" x2="320" y1={y} y2={y} className="cs-graph-grid" />)}
      <text x="4" y="12" className="cs-graph-axis">10x</text><text x="4" y="64" className="cs-graph-axis">1x</text><text x="4" y="132" className="cs-graph-axis">0.1x</text>
      <polyline points="20,68 110,40 200,96 300,68" className="cs-graph-line" />
      {[[20, 68], [110, 40], [200, 96], [300, 68]].map(([x, y], i) => <circle key={i} cx={x} cy={y} r="8" className="cs-graph-point" role="slider" aria-label={`Speed at ${i * 33} %`} tabIndex={0} />)}
      <line x1="150" x2="150" y1="0" y2="136" className="cs-graph-playhead" />
    </svg>
  )
  return (
    <svg className="cs-graph" viewBox="0 0 320 160" role="group" aria-label="Curve of Brightness">
      {[80, 160, 240].map((x) => <line key={x} x1={x} x2={x} y1="0" y2="160" className="cs-graph-grid" />)}
      {[40, 80, 120].map((y) => <line key={y} x1="0" x2="320" y1={y} y2={y} className="cs-graph-grid" />)}
      <path d="M0 160 C110 150 200 30 320 0" className="cs-graph-ghost" />
      <path d="M0 160 C90 140 170 60 320 0" className="cs-graph-line" />
      {[[0, 160], [130, 98], [320, 0]].map(([x, y], i) => <circle key={i} cx={x} cy={y} r="9" className="cs-graph-point" role="slider" aria-label={`Point ${i + 1} of 3`} tabIndex={0} />)}
    </svg>
  )
}
