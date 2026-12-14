import { Button } from "../Button/Button.tsx"
import { Icon } from "../../lib/icons.tsx"

export interface GraphEditorProps {
  /** `curve` kurva nada (Graphs), `speed` kurva kecepatan (beat), `wheel` roda warna, `scope` histogram/waveform. */
  kind: "curve" | "speed" | "wheel" | "scope" | "tone" | "tone-parametric" | "tone-phone" | "grading"
}

/** Editor grafis di panel efek KALA. Gambar milik app; panduan menetapkan bingkai, garis, pegangan, dan target sentuh. */
export function GraphEditor({ kind }: GraphEditorProps) {
  if (kind === "wheel") return (
    <div className="cs-wheel" role="img" aria-label="Colour wheel of the shadows: press and drag to pick a tint">
      <span className="cs-wheel-puck" style={{ left: "62%", top: "40%" }} />
    </div>
  )
  if (kind === "grading") return (
    <div className="cs-tone">
      <div className="cs-tone-head">
        <div className="cs-tone-modes" role="tablist" aria-label="Grading">
          {["Shadows", "Midtones", "Highlights", "Global"].map((z) => [
            z === "Global" ? <span key="sep" className="cs-tone-sep" aria-hidden="true" /> : null,
            <button key={z} type="button" role="tab" className="cs-tone-ch" aria-selected={z === "Global"} aria-label={z} title={z}><span className="cs-zone" data-zone={z.toLowerCase()} /></button>
          ])}
        </div>
        <Button variant="text" size="small" icon="restore" label="Reset Color Grading" />
      </div>
      <p className="cs-tone-readout">Global</p>
      <div className="cs-wheel" role="img" aria-label="Colour wheel of Global: press and drag to pick a tint"><span className="cs-wheel-puck" style={{ left: "50%", top: "50%" }} /></div>
      <p className="cs-tone-readout">Hue 0 · Sat 0 · Lum 0 (tanpa Blending dan Balance di Global)</p>
    </div>
  )
  if (kind === "scope") return (
    <svg className="cs-graph cs-graph-scope" viewBox="0 0 512 128" role="img" aria-label="Histogram">
      <path d="M0 128 C60 120 90 40 150 60 S260 10 320 70 S440 110 512 128 Z" className="cs-graph-fill" />
    </svg>
  )
  if (kind === "tone") return (
    <div className="cs-tone">
      <div className="cs-tone-head">
        <div className="cs-tone-modes" role="tablist" aria-label="Curve">
          {["RGB", "Red", "Green", "Blue"].map((m) => (
            <button key={m} type="button" role="tab" className="cs-tone-ch" data-channel={m.toLowerCase()} aria-selected={m === "Red"} aria-label={m} title={m}><span className="cs-tone-ring" /></button>
          ))}
          <button type="button" role="tab" className="cs-tone-ch" aria-selected={false} aria-label="Parametric" title="Parametric"><Icon name="chart-spline" /></button>
        </div>
        <Button variant="text" size="small" icon="restore" label="Reset Red" />
      </div>
      <svg className="cs-graph cs-graph-tone" viewBox="0 0 256 256" role="group" aria-label="Red curve">
        {[64, 128, 192].map((v) => <g key={v}><line x1={v} x2={v} y1="0" y2="256" className="cs-graph-grid" /><line x1="0" x2="256" y1={v} y2={v} className="cs-graph-grid" /></g>)}
        <line x1="0" y1="256" x2="256" y2="0" className="cs-graph-grid cs-graph-diag" />
        <path d="M0 256 C70 236 110 150 256 0" className="cs-graph-ghost" />
        <path d="M0 256 C60 200 120 96 256 0" className="cs-graph-line" data-channel="red" />
        {[[0, 256], [112, 120], [256, 0]].map(([x, y], i) => <circle key={i} cx={x} cy={y} r="9" className="cs-graph-point" role="slider" aria-label={`Point ${i + 1} of 3`} tabIndex={0} />)}
      </svg>
      <p className="cs-tone-readout">Input 112 · Output 136</p>
    </div>
  )
  if (kind === "tone-parametric") return (
    <div className="cs-tone">
      <svg className="cs-graph cs-graph-tone" viewBox="0 0 256 256" role="group" aria-label="Parametric curve">
        {[64, 128, 192].map((v) => <g key={v}><line x1={v} x2={v} y1="0" y2="256" className="cs-graph-grid" /><line x1="0" x2="256" y1={v} y2={v} className="cs-graph-grid" /></g>)}
        <line x1="0" y1="256" x2="256" y2="0" className="cs-graph-grid cs-graph-diag" />
        {[[0, 64, "Shadows", 0], [64, 64, "Darks", -12], [128, 64, "Lights", 20], [192, 64, "Highlights", 0]].map(([x, w, n, v]) => (
          <rect key={n} x={x} width={w} y="0" height="256" className="cs-graph-region" data-active={n === "Lights"} role="slider" tabIndex={0} aria-label={String(n)} aria-valuemin={-100} aria-valuemax={100} aria-valuenow={Number(v)} />
        ))}
        <path d="M0 256 C80 200 120 120 256 0" className="cs-graph-line" />
      </svg>
      <div className="cs-tone-split" role="group" aria-label="Region edges">
        {[["Shadow split", 25], ["Midtone split", 50], ["Highlight split", 75]].map(([n, v]) => (
          <span key={n} className="cs-tone-split-thumb" style={{ left: `${v}%` }} role="slider" tabIndex={0} aria-label={String(n)} aria-valuenow={Number(v)} />
        ))}
      </div>
      <p className="cs-tone-readout">Lights +20</p>
    </div>
  )
  if (kind === "tone-phone") return (
    <div>
      <div className="cs-tone-photo">
        <svg className="cs-graph cs-graph-tone" viewBox="0 0 256 256" role="group" aria-label="RGB curve">
          {[64, 128, 192].map((v) => <g key={v}><line x1={v} x2={v} y1="0" y2="256" className="cs-graph-grid" /><line x1="0" x2="256" y1={v} y2={v} className="cs-graph-grid" /></g>)}
          <line x1="0" y1="256" x2="256" y2="0" className="cs-graph-grid cs-graph-diag" />
          <path d="M0 256 C60 250 90 200 128 128 S200 10 256 0" className="cs-graph-line" />
          {[[0, 256], [64, 210], [192, 40], [256, 0]].map(([x, y], i) => <circle key={i} cx={x} cy={y} r="9" className="cs-graph-point" role="slider" aria-label={`Point ${i + 1} of 4`} tabIndex={0} />)}
        </svg>
        <p className="cs-tone-readout">Input 192 · Output 216</p>
      </div>
      <div className="cs-tone-bar">
        <div className="cs-tone-bar-head">
          <span className="cs-tone-bar-title">Curve</span>
          <Button variant="text" size="small" icon="restore" label="Reset RGB" />
          <Button variant="tonal" size="small">Done</Button>
        </div>
        <div className="cs-tone-bar-modes" role="group" aria-label="Curve">
          {["RGB", "Red", "Green", "Blue"].map((m) => (
            <button key={m} type="button" className="cs-tone-ch" data-channel={m.toLowerCase()} aria-pressed={m === "RGB"} aria-label={m}><span className="cs-tone-ring" /></button>
          ))}
          <button type="button" className="cs-tone-ch" aria-pressed={false} aria-label="Parametric"><Icon name="chart-spline" size="lg" /></button>
        </div>
      </div>
    </div>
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
