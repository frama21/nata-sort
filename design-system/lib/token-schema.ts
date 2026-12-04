// Bentuk tokens.json. Dipakai generator tokens.css dan halaman Fondasi di Storybook.

/** Nilai satu token: sama di semua tema, atau per tema (`{ dark, light }`). `{nama}` merujuk token warna lain. */
export type TokenValue = string | Record<string, string>

export interface Token {
  name: string
  value: TokenValue
  usage?: string
}

export interface TokenFamily {
  note?: string
  tokens: Token[]
}

export interface TypeStyle {
  name: string
  family?: string
  fontSize: string
  lineHeight: string
  fontWeight: number
  letterSpacing?: string
  sample?: string
  usage?: string
}

export interface Tokens {
  name: string
  version: string
  color: TokenFamily & { themes: { id: string; name: string }[] }
  type: {
    fonts: { family: string; file: string; weight: string | number; style?: string }[]
    families: Record<string, string>
    groups: { name?: string; family: string; styles: TypeStyle[] }[]
  }
  shadow?: TokenFamily
  [family: string]: unknown
}

/** Keluarga token selain warna, tipe, dan bayangan (spacing, radius, size, zIndex, duration, easing). */
export function otherFamilies(t: Tokens): [string, TokenFamily][] {
  return Object.entries(t).filter(
    (e): e is [string, TokenFamily] => !["name", "version", "color", "type"].includes(e[0]) && typeof e[1] === "object" && e[1] !== null && "tokens" in e[1]
  )
}

/** Nilai token untuk satu tema; rujukan `{nama}` diselesaikan ke warna akhirnya. */
export function resolveColor(t: Tokens, token: Token, theme: string): string {
  const first = t.color.themes[0].id
  const raw = typeof token.value === "string" ? token.value : token.value[theme] ?? token.value[first]
  const ref = /^\{(.+)\}$/.exec(raw)
  if (!ref) return raw
  const target = t.color.tokens.find((x) => x.name === ref[1])
  return target ? resolveColor(t, target, theme) : raw
}
