import { cardSurfaces, inkColor, legibleOn, readsOn, towards } from '../../profile/lib/readableColor'
import type { Ink } from '../../profile/lib/profileInk'
import type { NameStyle } from '../../profile/lib/nameStyle'
import { roleColorCss } from './permissions'
import { stableBy } from './stableBy'

// Como a cor do cargo é pintada (ADR 0112): lisa, degradê de duas cores ou o
// holográfico. Quem desenha o nome é o StyledName, com as variáveis daqui
// (classe .role-paint em assets/nameStyle.css). Puro.

export type RoleColorStyle = 'solid' | 'gradient' | 'holographic'

/** O que a pintura precisa saber de um cargo. */
export interface ColoredRole {
  /** A primeira cor (a única na cor lisa). */
  color: number | null
  /** Ausente em servidor antigo: lisa. */
  color_style?: string
  color_secondary?: number | null
}

/** O estilo do cargo; ausente ou desconhecido (app desatualizado) é a cor lisa. */
export const roleColorStyle = ({ color_style }: Pick<ColoredRole, 'color_style'>): RoleColorStyle =>
  color_style === 'gradient' || color_style === 'holographic' ? color_style : 'solid'

/** As três cores do preset (backend/internal/role/color.go; um teste confere). */
export const HOLOGRAPHIC_COLORS = [0xa9c9ff, 0xffbbec, 0xffc3a0] as const

/** O mesmo matiz mais escuro: os tons claros do preset virariam cinza num fundo claro. */
const HOLOGRAPHIC_ON_LIGHT = ['#2f62c9', '#b83280', '#a8500f']

/** Degradê para fundo escuro e para fundo claro; o CSS escolhe pelo tema. */
export type RolePaintVars = Record<'--role-dark' | '--role-light', string>

export interface RolePaint {
  /** A cor lisa (a primeira do degradê): herdada pelo que não leva degradê. */
  color: string
  /** Essa cor puxada até ler em fundo escuro (o nome por cima do vídeo da call). */
  onDark: string
  /** Só no degradê e no holográfico. */
  vars?: RolePaintVars
  /** Fundo da bolinha do cargo. */
  swatch: string
}

/**
 * Os piores fundos de um nome em cada tipo de tema: os menus do Pôr do sol e da
 * Floresta (os escuros mais claros) e o cinza do Claro.
 */
const SURFACES: Record<'dark' | 'light', string[]> = {
  dark: ['#422b25', '#20392c'],
  light: ['#f3f3f4']
}
const THEME_INK: Record<'dark' | 'light', Ink> = { dark: 'light', light: 'dark' }

/** As cores do cargo em CSS: nenhuma, uma (lisa), duas ou três. */
export function roleColors(role: ColoredRole): string[] {
  const first = roleColorCss(role.color)
  if (!first) return []
  if (role.color_style === 'holographic') return HOLOGRAPHIC_COLORS.map((c) => roleColorCss(c)!)
  const second = role.color_style === 'gradient' ? roleColorCss(role.color_secondary) : undefined
  return second ? [first, second] : [first]
}

/** O degradê também passa pelo meio de cada par de cores, que pode ler pior que as duas. */
const middlesRead = (stops: string[], surfaces: string[]): boolean =>
  stops.slice(1).every((stop, i) => readsOn(towards(stops[i], stop, 0.5), surfaces))

/**
 * `colors` legíveis em todas as `surfaces`: cada uma sozinha e, se o meio entre
 * duas ainda não lê, todas um pouco mais perto da cor do texto.
 */
function legibleStops(colors: string[], surfaces: string[], ink: Ink): string[] {
  let stops = colors.map((c) => legibleOn(c, surfaces, ink))
  for (let i = 0; i < 10 && !middlesRead(stops, surfaces); i++) {
    stops = stops.map((c) => towards(c, inkColor(ink), 0.1))
  }
  return stops
}

/** As cores do cargo legíveis no tema. */
export function roleStops(role: ColoredRole, scheme: 'dark' | 'light'): string[] {
  const onLight = scheme === 'light' && roleColorStyle(role) === 'holographic'
  const colors = onLight ? HOLOGRAPHIC_ON_LIGHT : roleColors(role)
  return legibleStops(colors, SURFACES[scheme], THEME_INK[scheme])
}

/** Ida e volta: o fim emenda no começo, e a animação não dá salto. */
const loop = (stops: string[]): string =>
  `linear-gradient(90deg, ${[...stops, ...stops.slice(0, -1).reverse()].join(', ')})`

function buildPaint(role: ColoredRole): RolePaint | undefined {
  const colors = roleColors(role)
  if (colors.length === 0) return undefined
  const dark = roleStops(role, 'dark')
  const base = { color: colors[0], onDark: dark[0] }
  if (colors.length === 1) return { ...base, swatch: colors[0] }
  return {
    ...base,
    swatch: `linear-gradient(135deg, ${colors.join(', ')})`,
    vars: { '--role-dark': loop(dark), '--role-light': loop(roleStops(role, 'light')) }
  }
}

const paintOf = stableBy(buildPaint)

/**
 * A pintura do cargo (undefined = sem cor). Cores iguais devolvem o mesmo
 * objeto: reler os cargos do servidor não redesenha a lista nem o chat.
 */
export function rolePaint(role: ColoredRole | undefined): RolePaint | undefined {
  if (!role) return undefined
  return paintOf(`${role.color}|${role.color_style}|${role.color_secondary}`, role)
}

/** O degradê sobre o fundo de um cartão de perfil (vazio = segue o tema do app). */
export function paintOver(
  role: ColoredRole,
  background: string[],
  ink: Ink
): RolePaintVars | undefined {
  const vars = rolePaint(role)?.vars
  if (!vars || background.length === 0) return vars
  const image = loop(legibleStops(roleColors(role), cardSurfaces(background, ink), ink))
  return { '--role-dark': image, '--role-light': image }
}

/**
 * O degradê do cargo num nome com o estilo `style` da pessoa: só quando o
 * estilo não traz cor nem efeito. É a precedência que a cor lisa já tem.
 */
export function rolePaintFor(
  paint: RolePaint | undefined,
  style: NameStyle
): RolePaintVars | undefined {
  return style.effect === 'solid' && style.colors.length === 0 ? paint?.vars : undefined
}
