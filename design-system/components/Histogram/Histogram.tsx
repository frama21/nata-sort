/** Histogram RGB di puncak panel edit: tiga kanal semi-transparan di atas `canvas`. Data contoh. `bleed`: selebar panel tanpa padding, 128 px. */
export function Histogram({ bleed }: { bleed?: boolean } = {}) {
  const curve = (c: number, w: number) => Array.from({ length: 64 }, (_, i) => {
    const x = i / 63, y = Math.exp(-((x - c) ** 2) / w) * 0.9 + 0.04
    return `${(x * 256).toFixed(1)},${(80 - y * 76).toFixed(1)}`
  }).join(" ")
  return (
    <div className="cs-histo" data-bleed={bleed || undefined} role="img" aria-label="Histogram">
      <svg viewBox="0 0 256 80" preserveAspectRatio="none" aria-hidden="true">
        <polygon className="cs-histo-r" points={`0,80 ${curve(0.62, 0.02)} 256,80`} />
        <polygon className="cs-histo-g" points={`0,80 ${curve(0.5, 0.03)} 256,80`} />
        <polygon className="cs-histo-b" points={`0,80 ${curve(0.38, 0.025)} 256,80`} />
      </svg>
      <span className="cs-histo-meta">ISO 400, 1/250 s, f/2.0</span>
    </div>
  )
}
