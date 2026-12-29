// A tinta do nome: uma cor só ou um degradê. O Android não recorta fundo no texto, então o degradê deitado vira
// uma cor por letra (o texto continua texto: reticências, emoji e leitor de tela funcionam). Puro.
import { hexRgb } from '../effects/util'

/** Paradas do degradê: posição (0 a 1) e cor. */
export type Stops = readonly (readonly [number, string])[]

const HEX = (v: number): string => Math.round(v).toString(16).padStart(2, '0')

/** A cor do degradê na posição (o degradê se repete, como o fundo do CSS). */
export function colorAt(stops: Stops, position: number): string {
  const t = position === 1 ? 1 : ((position % 1) + 1) % 1
  const next = stops.findIndex(([at]) => at >= t)
  if (next <= 0) return stops[next === 0 ? 0 : stops.length - 1][1]
  const [[from, a], [to, b]] = [stops[next - 1], stops[next]]
  const [start, end] = [hexRgb(a), hexRgb(b)]
  const mix = to > from ? (t - from) / (to - from) : 0
  return `#${start.map((v, i) => HEX(v + (end[i] - v) * mix)).join('')}`
}

/** Letras de verdade (emoji com tom de pele e acento combinado contam como uma). */
export function nameGraphemes(text: string): string[] {
  if (typeof Intl !== 'undefined' && 'Segmenter' in Intl) {
    const segments = new Intl.Segmenter(undefined, { granularity: 'grapheme' }).segment(text)
    return Array.from(segments, (s) => s.segment)
  }
  // O motor do app não tem Segmenter: junta à letra o que se combina com ela (acento, tom de pele, união de emoji).
  return text.match(/\P{M}(?:\p{M}|\p{Emoji_Modifier}|\u200d\P{M}\p{M}*)*/gu) ?? []
}

export interface InkRun {
  text: string
  color: string
}

/** O pedaço do degradê que o nome mostra: `from` é onde começa e `span` quanto cabe na largura dele. */
export interface Window {
  from: number
  span: number
}

export const WHOLE: Window = { from: 0, span: 1 }

/** O nome em pedaços de uma cor só; letras vizinhas da mesma cor ficam juntas. */
export function inkRuns(name: string, stops: Stops, { from, span }: Window = WHOLE): InkRun[] {
  const letters = nameGraphemes(name)
  const runs: InkRun[] = []
  letters.forEach((text, i) => {
    const at = letters.length > 1 ? i / (letters.length - 1) : 0.5
    const color = colorAt(stops, from + at * span)
    const last = runs.at(-1)
    if (last?.color === color) last.text += text
    else runs.push({ text, color })
  })
  return runs
}
