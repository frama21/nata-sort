// Tabel token untuk halaman Fondasi. Semua data dibaca dari tokens.json, jadi tabel selalu sama dengan token.
import raw from "../tokens.json"
import { otherFamilies, resolveColor, type Tokens } from "../lib/token-schema.ts"
import "./foundations.css"

const tokens = raw as unknown as Tokens
const themes = tokens.color.themes

/** Sampul suite: satu bingkai, tiga potongan, seperti ketiga logo. */
export function Cover() {
  return (
    <div className="fd-cover-wrap">
      <div className="fd-cover">
        <svg className="fd-cover-art" viewBox="0 0 480 288" aria-hidden="true">
          <path className="fd-frame" d="M182 56 H254 A16 16 0 0 1 270 72 V120 A16 16 0 0 0 286 136 H334 A16 16 0 0 1 350 152 V224 A32 32 0 0 1 318 256 H182 A32 32 0 0 1 150 224 V88 A32 32 0 0 1 182 56 Z" />
          <circle className="fd-ember" cx="314" cy="92" r="34" />
          <rect className="fd-teal" x="62" y="168" width="64" height="64" rx="12" />
          <rect className="fd-blue" x="390" y="40" width="20" height="216" rx="10" />
        </svg>
        <div className="fd-cover-text">
          <h1 className="fd-cover-name">Creative<br />Suite</h1>
          <p className="fd-cover-tag">Satu bingkai, tiga potongan: NATA, RONA, KALA.</p>
        </div>
      </div>
    </div>
  )
}

/** Semua token warna, nilai per tema, dan pemakaiannya. */
export function ColorTable() {
  return (
    <div className="fd-table">
      <table>
        <thead>
          <tr><th>Token</th>{themes.map((t) => <th key={t.id}>{t.name}</th>)}<th>Pemakaian</th></tr>
        </thead>
        <tbody>
          {tokens.color.tokens.map((tk) => (
            <tr key={tk.name}>
              <td><code>--{tk.name}</code></td>
              {themes.map((th) => {
                const c = resolveColor(tokens, tk, th.id)
                return <td key={th.id} className="fd-num"><span className="fd-swatch" style={{ background: c }} /><code>{c}</code></td>
              })}
              <td>{tk.usage}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

/** Gaya teks dengan contoh yang dirender memakai kelas tokens.css. */
export function TypeTable() {
  return (
    <div className="fd-table">
      <table>
        <thead><tr><th>Kelas</th><th>Contoh</th><th>Ukuran</th><th>Pemakaian</th></tr></thead>
        <tbody>
          {tokens.type.groups.flatMap((g) => g.styles).map((s) => (
            <tr key={s.name}>
              <td><code>.{s.name}</code></td>
              <td><span className={s.name}>{s.sample ?? s.name}</span></td>
              <td className="fd-num">{s.fontSize} / {s.lineHeight}, {s.fontWeight}</td>
              <td>{s.usage}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

/** Satu keluarga token (spacing, radius, shadow, size, zIndex, duration, easing). */
export function FamilyTable({ family }: { family: string }) {
  const fam = otherFamilies(tokens).find(([k]) => k === family)?.[1]
  if (!fam) return <p>Keluarga token “{family}” tidak ada di tokens.json.</p>
  return (
    <>
      {fam.note && <p>{fam.note}</p>}
      <div className="fd-table">
        <table>
          <thead><tr><th>Token</th><th>Nilai</th><th>Pemakaian</th></tr></thead>
          <tbody>
            {fam.tokens.map((tk) => (
              <tr key={tk.name}>
                <td><code>--{tk.name}</code></td>
                <td className="fd-num"><code>{typeof tk.value === "string" ? tk.value : themes.map((th) => `${th.name}: ${(tk.value as Record<string, string>)[th.id]}`).join("; ")}</code></td>
                <td>{tk.usage}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  )
}

/** Nama keluarga token selain warna dan tipe, untuk halaman Ukuran dan gerak. */
export const FAMILIES = otherFamilies(tokens).map(([k]) => k)
