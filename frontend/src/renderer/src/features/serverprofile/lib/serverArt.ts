// Fundos do banner e da faixa: a paleta de degradês próprios da Salinha ou uma
// imagem enviada. Os ids são os mesmos que o backend aceita
// (internal/serverprofile/validate.go). Puro.

import { profileMediaSrc } from '../../profile/lib/profileMedia'
import type { ServerArt } from '../api/serverProfile'
import { fillCss } from './bannerFill'

export interface ArtPreset {
  /** '' = o degradê padrão. */
  id: string
  label: string
  /** A cor do meio: ponto de partida da cor livre (e a reserva no backend, banner_fill.go). */
  color: string
  css: string
}

function sky(id: string, label: string, top: string, middle: string, glow: string): ArtPreset {
  const css = `radial-gradient(120% 90% at 50% 120%, ${glow} 0%, transparent 70%), linear-gradient(180deg, ${top} 0%, ${middle} 100%)`
  return { id, label, color: middle, css }
}

export const ART_PRESETS: ArtPreset[] = [
  sky('', 'Padrão', '#2b2d42', '#3a3f5c', '#6a7199'),
  sky('noite', 'Noite', '#0d0f16', '#191c28', '#4a4f66'),
  sky('rosa', 'Rosa', '#c2185b', '#e6467e', '#ffa3c7'),
  sky('vermelho', 'Vermelho', '#b3201f', '#dc3a32', '#ff9a85'),
  sky('laranja', 'Laranja', '#c75a12', '#ea7f24', '#ffc48a'),
  sky('amarelo', 'Amarelo', '#c99a10', '#e8bd2a', '#fff0a3'),
  sky('roxo', 'Roxo', '#5b2a9d', '#7c4dbd', '#c9a3f2'),
  sky('azul', 'Azul', '#0b6fc2', '#1f97e6', '#8fd6ff'),
  sky('turquesa', 'Turquesa', '#128a7f', '#2cbfae', '#a6f5ea'),
  sky('verde', 'Verde', '#2f6b1f', '#4d8f2e', '#a8d67e'),
  sky('cinza', 'Cinza', '#3a3b40', '#55565d', '#9a9ba3')
]

/** Só o caminho que o nosso upload gera: nada que escape do url() do CSS. */
const SAFE_IMAGE = /^(\/api\/server-profile-images\/[0-9a-zA-Z-]+|blob:[^"\\]+)$/

export function findPreset(id: string): ArtPreset {
  return ART_PRESETS.find((p) => p.id === id) ?? ART_PRESETS[0]
}

/** O quadro parado fica por baixo da animada: nada pisca enquanto ela carrega. */
function imageLayers(art: ServerArt, apiBase: string, animate: boolean): string {
  const url = `url("${profileMediaSrc(art.image, apiBase)}")`
  if (!art.animated) return url
  const still = `url("${profileMediaSrc(`${art.image}/static`, apiBase)}")`
  return animate ? `${url}, ${still}` : still
}

/**
 * O CSS do fundo: imagem > cor livre ou degradê próprio > degradê da paleta.
 * `apiBase`: o API_BASE_URL (a imagem vem da origem dele). `animate`: a imagem que
 * se mexe só se mexe se pedirem; senão, o quadro parado.
 */
export function artBackground(art: ServerArt, apiBase: string, animate = false): React.CSSProperties {
  if (SAFE_IMAGE.test(art.image)) {
    return { backgroundImage: imageLayers(art, apiBase, animate), backgroundSize: 'cover', backgroundPosition: 'center' }
  }
  const fill = art.colors ? fillCss(art.colors, art.angle ?? 0) : null
  return { backgroundImage: fill ?? findPreset(art.preset).css }
}

/** A faixa escolhida; null = o servidor não tem (o cabeçalho fica como sempre). */
export function resolveArt(art: ServerArt | null | undefined): ServerArt | null {
  return art && (art.preset || art.image || art.colors?.length) ? art : null
}
