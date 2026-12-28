// Adaptado do desktop (frontend/src/renderer/src/features/servers/lib/rolePaint.ts): as cores do cargo no nome,
// legíveis sobre os fundos do app. Mudou lá, mude aqui. Puro.
import { contrastRatio } from '../../../shared/lib/contrast'
import { colors, isLightTheme } from '../../../shared/theme/tokens'
import { ensureContrast, mix } from '../../appearance/lib/colorMath'
import { roleColors, roleColorStyle, type LookRole } from './roleLook'

export type ColoredRole = Pick<LookRole, 'color' | 'color_style' | 'color_secondary'>

interface Ground {
  scheme: 'dark' | 'light'
  /** Os fundos em que o nome aparece. */
  surfaces: readonly string[]
}

/** O mesmo matiz mais escuro: os tons claros do preset virariam cinza num fundo claro. */
const HOLOGRAPHIC_ON_LIGHT = ['#2f62c9', '#b83280', '#a8500f']
const AA = 4.5
const NONE: readonly string[] = []

/** O degradê também passa pelo meio de cada par de cores, que pode ler pior que as duas. */
const middlesRead = (stops: string[], surfaces: readonly string[]): boolean =>
  stops.slice(1).every((stop, i) => surfaces.every((surface) => contrastRatio(mix(stops[i], stop, 0.5), surface) >= AA))

/** As cores do cargo legíveis num fundo: nenhuma, uma (lisa), duas ou três. */
export function inkOf(role: ColoredRole, { scheme, surfaces }: Ground): string[] {
  const own = roleColors(role)
  const base = own.length > 0 && scheme === 'light' && roleColorStyle(role.color_style) === 'holographic' ? HOLOGRAPHIC_ON_LIGHT : own
  const toward = scheme === 'light' ? '#000000' : '#ffffff'
  let stops = base.map((color) => ensureContrast(color, [...surfaces], AA, toward))
  for (let i = 0; i < 10 && !middlesRead(stops, surfaces); i++) stops = stops.map((color) => mix(color, toward, 0.1))
  return stops
}

/** As cores num fundo, feitas uma vez: cores iguais devolvem a mesma lista, e reler os cargos não redesenha os nomes. */
function inkOn(ground: Ground): (role: ColoredRole | undefined) => readonly string[] {
  const known = new Map<string, readonly string[]>()
  return (role) => {
    if (role?.color == null) return NONE
    const key = `${role.color}|${roleColorStyle(role.color_style)}|${role.color_secondary ?? ''}`
    const ink = known.get(key) ?? inkOf(role, ground)
    known.set(key, ink)
    return ink
  }
}

/** As cores do cargo no tema de agora. */
export const roleInk = inkOn({ scheme: isLightTheme ? 'light' : 'dark', surfaces: [colors.bgPrimary, colors.bgFloating, colors.bgSurface] })

/** As cores do cargo por cima de vídeo, na placa escura do bloco da chamada: valem as de fundo escuro em qualquer tema. */
export const roleInkOnMedia = inkOn({ scheme: 'dark', surfaces: ['#422b25', '#20392c'] })
