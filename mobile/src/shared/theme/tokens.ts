// Tokens de cor da Salinha, espelho de frontend/src/renderer/src/assets/theme.css. Use sempre estes, nunca hex
// solto. O tema escolhido é lido uma vez, aqui, antes de qualquer tela montar: trocar reinicia o app (ADR 0134).
import { natalInUse } from './natalSeason'
import { NATAL_THEME } from './natalTheme'
import { savedTheme, type ThemeExtras } from './savedTheme'
import { radiusFor, spacingFor } from './themeShape'

/** O tema Escuro, o padrão. Também é o das telas que ficam sempre escuras (mídia em tela cheia). */
export const darkColors = {
  bgApp: '#121214',
  bgTertiary: '#121214',
  bgSecondary: '#121214',
  bgPrimary: '#1a1a1e',
  bgMembers: '#222327',
  bgSurface: '#242429',
  bgFloating: '#252429',
  bgInput: '#222327',
  bgAccent: '#323237',
  borderSubtle: 'rgba(151, 151, 159, 0.122)',
  borderNormal: 'rgba(151, 151, 159, 0.2)',
  borderStrong: 'rgba(151, 151, 159, 0.439)',
  textStrong: '#fbfbfb',
  textNormal: '#efeff1',
  textSecondary: '#abacb2',
  textMuted: '#96979e',
  textFaint: '#8a8b92',
  textLink: '#4d96ee',
  textBrand: '#94a8ff',
  textPositive: '#5eb479',
  textDanger: '#ffa09b',
  textWarning: '#fcb529',
  interactiveNormal: '#96979e',
  interactiveMuted: '#4e5058',
  brand: '#5865f2',
  brandHover: '#4752c4',
  green: '#45a366',
  greenStrong: '#248046',
  red: '#da3e44',
  redStrong: '#da373c',
  yellow: '#f0b232',
  white: '#ffffff'
} as const

export type ColorName = keyof typeof darkColors
export type Colors = Record<ColorName, string>

/** O Natal está ligado nesta abertura, por cima do tema da pessoa (ADR 0101)? */
export const isNatalTheme = natalInUse()
const saved = isNatalTheme ? NATAL_THEME : savedTheme()

/** As cores do tema em uso. */
export const colors: Colors = { ...darkColors, ...saved?.colors }

/** O tema em uso é claro? (barra de status, véus) */
export const isLightTheme = saved?.scheme === 'light'

/** Véu neutro por cima do fundo (hover, trilhas, fichas): branco nos temas escuros, preto nos claros. */
export const veil = (alpha: number): string => (isLightTheme ? `rgba(0, 0, 0, ${alpha})` : `rgba(255, 255, 255, ${alpha})`)

/** O que o tema próprio em uso tem além das cores (forma, degradês e a arte de fundo); null nos temas prontos. */
export const themeExtras: ThemeExtras | null = saved?.extras ?? null
const gradientFill = (css: string | undefined): { backgroundImage: string } | null => (css ? { backgroundImage: css } : null)
/** Degradê dos botões de destaque e dos cartões e menus, por cima da cor (null = cor lisa). */
export const brandFill = gradientFill(themeExtras?.brand)
export const surfaceFill = gradientFill(themeExtras?.surface)

export const spacing = spacingFor({ xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 }, themeExtras?.shape.density)

export const radius = { ...radiusFor({ sm: 4, md: 8, lg: 12 }, themeExtras?.shape.radius), pill: 999 }

export const fontSize = { xs: 12, sm: 14, md: 16, lg: 20, xl: 24, xxl: 32 } as const

/** Alvo mínimo de toque (dp): 44 é o piso de acessibilidade do app. */
export const MIN_TOUCH = 44

/** Largura máxima do conteúdo: telas de formulário centralizam acima disso (tablet). */
export const MAX_CONTENT_WIDTH = 768

/**
 * Noite das telas de conta: o quarto da landing (site/landing/landing.css). Visual
 * fixo de marca, igual ao desktop (frontend/.../assets/authNight.css).
 */
export const night = {
  sky: '#0a0422',
  bg: '#160a3d',
  glow: '#2a1278',
  room: '#2a0e85',
  room2: '#4b22c9',
  frame: '#9b6aff',
  lilac: '#c9b2ff',
  light: '#e6dbff',
  ink: '#1d0a57',
  shadow: '#07021a',
  text: '#f3efff',
  soft: '#c3b8e8',
  muted: '#a99cd6',
  faint: '#9488c8',
  input: '#0d0530',
  card: 'rgba(24, 11, 66, 0.97)',
  line: 'rgba(201, 178, 255, 0.32)',
  lineSoft: 'rgba(201, 178, 255, 0.18)',
  surface: 'rgba(201, 178, 255, 0.1)',
  mark: 'rgba(230, 219, 255, 0.24)',
  shade: '#4a3a86',
  bulbOff: '#3b2b7a',
  danger: '#ffb3ae',
  dangerLine: 'rgba(255, 143, 136, 0.5)',
  dangerBg: 'rgba(255, 143, 136, 0.12)',
  success: '#8fd6a4',
  successLine: 'rgba(94, 180, 121, 0.5)',
  successBg: 'rgba(94, 180, 121, 0.14)',
  online: '#45a366'
} as const

/** Cores da barrinha de força da senha (1 fraca … 4 forte). */
export const strengthColors = ['transparent', '#ff8f88', '#fcb529', '#c9b2ff', '#5eb479'] as const

/** Letra de mão do bilhete (Caveat, carregada em app/(auth)/_layout.tsx; ADR 0094). */
export const HAND_FONT = 'Caveat'
