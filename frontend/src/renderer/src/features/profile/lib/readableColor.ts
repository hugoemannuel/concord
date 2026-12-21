// Cor de texto legível sobre o fundo escolhido no perfil. Cargos e faixas têm
// cor própria (cinza, prata...) e somem num fundo rosa ou claro; aqui ela é
// puxada para o texto do cartão até dar contraste. Cor que já lê fica como está.

import { composite, contrastRatio, parseColor } from '../../../shared/lib/contrast'
import { DARK_INK, LIGHT_INK, type Ink } from './profileInk'

/** Mínimo de contraste (WCAG AA para texto pequeno). */
const MIN_RATIO = 4.5
const STEPS = 10

/** Véu que o cartão põe nos blocos de informação (--bg-input em profileTheme.css). */
const VEIL: Record<Ink, string> = {
  dark: 'rgb(255 255 255 / 0.45)',
  light: 'rgb(0 0 0 / 0.3)'
}

function hex(n: number): string {
  return Math.round(n).toString(16).padStart(2, '0')
}

/** `from` puxada `amount` (0–1) na direção de `to`; cor inválida volta como veio. */
export function towards(from: string, to: string, amount: number): string {
  const a = parseColor(from)
  const b = parseColor(to)
  if (!a || !b) return from
  const mix = (x: number, y: number): string => hex(x + (y - x) * amount)
  return `#${mix(a.r, b.r)}${mix(a.g, b.g)}${mix(a.b, b.b)}`
}

/** A cor do texto claro ou escuro. */
export const inkColor = (ink: Ink): string => (ink === 'dark' ? DARK_INK : LIGHT_INK)

/** O fundo real do bloco: a cor do perfil com o véu por cima, opaca. */
function veiled(point: string, ink: Ink): string {
  const veil = parseColor(VEIL[ink])
  const base = parseColor(point)
  if (!veil || !base) return point
  const { r, g, b } = composite(veil, base)
  return `rgb(${r} ${g} ${b})`
}

/** A cor tem contraste de texto com todas as `surfaces` (cores opacas)? */
export const readsOn = (color: string, surfaces: string[]): boolean =>
  surfaces.every((s) => contrastRatio(color, s) >= MIN_RATIO)

/**
 * `color` ou, se ela não tem contraste com alguma das `surfaces` (cores
 * opacas), a mais próxima dela, na direção do texto `ink`, que tem com todas.
 */
export function legibleOn(color: string, surfaces: string[], ink: Ink): string {
  if (readsOn(color, surfaces)) return color
  const target = inkColor(ink)
  for (let i = 1; i <= STEPS; i++) {
    const candidate = towards(color, target, i / STEPS)
    if (readsOn(candidate, surfaces)) return candidate
  }
  return target
}

/**
 * Os fundos de um texto no cartão de perfil. `background` são as cores do fundo
 * (uma ou duas do degradê); vazio é perfil sem tema, que segue o tema do app.
 */
export function cardSurfaces(background: string[], ink: Ink): string[] {
  return background.filter((c) => parseColor(c)).map((p) => veiled(p, ink))
}

/** `color` legível no fundo do cartão de perfil (sem fundo próprio, não muda). */
export function readableColor(color: string, background: string[], ink: Ink): string {
  return parseColor(color) ? legibleOn(color, cardSurfaces(background, ink), ink) : color
}
