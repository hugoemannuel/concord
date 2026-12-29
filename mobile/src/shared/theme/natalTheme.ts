import type { ThemeColors } from './savedTheme'

// O tema de Natal do desktop (assets/theme.css e themeNatal.css): a arte de inverno atrás das conversas e das listas, com
// os painéis translúcidos; nas telas e folhas, os mesmos painéis opacos. Um teste confere com o CSS.

/** O fundo do desktop recortado em pé (a aurora e a vila). */
const ART = require('../../../assets/natal/fundo-pe.webp') as number

export const NATAL_THEME: ThemeColors = {
  scheme: 'dark',
  colors: {
    bgApp: '#06100d',
    bgTertiary: '#08140f',
    bgSecondary: '#0b1a15',
    bgPrimary: '#0a1713',
    bgMembers: '#0b1a15',
    bgSurface: '#12251f',
    bgFloating: '#10211b',
    // rgba(0, 0, 0, 0.34) sobre o painel do chat.
    bgInput: '#070f0d',
    bgAccent: '#1f372f',
    borderSubtle: 'rgba(255, 255, 255, 0.08)',
    borderNormal: 'rgba(255, 255, 255, 0.13)',
    borderStrong: 'rgba(255, 255, 255, 0.28)',
    textStrong: '#ffffff',
    textNormal: '#f1f6f3',
    textSecondary: '#d3ded8',
    textMuted: '#adbdb5',
    textFaint: '#a3b4ab',
    textLink: '#8fd0ff',
    textBrand: '#f6cf7d',
    textPositive: '#7be3a4',
    textDanger: '#ffa894',
    textWarning: '#f5c451',
    interactiveNormal: '#adbdb5',
    interactiveMuted: '#55695f',
    brand: '#c0273a',
    brandHover: '#a11f30',
    green: '#2fb46c',
    greenStrong: '#1f7f4a',
    red: '#f2553f',
    redStrong: '#cf3d24',
    yellow: '#f5c451',
    white: '#ffffff'
  },
  extras: {
    shape: { radius: 100, density: 'normal', font: 'default' },
    chat: { color: 'rgba(8, 19, 16, 0.56)' },
    side: { color: 'rgba(9, 22, 18, 0.62)' },
    art: { color: '#06100d', image: { asset: ART, blur: 0, veil: 'rgba(4, 12, 10, 0.25)' } }
  }
}

/** As cores dos enfeites (assets/themeNatal.css e natalShow.css): são do desenho, não tokens do tema. */
export const natalDecor = {
  wire: 'rgba(12, 28, 22, 0.9)',
  bulbs: ['#ff5d5d', '#ffd25a', '#4fe394', '#62c6ff'],
  hat: '#d8323c',
  snow: '#ffffff',
  sparks: ['#ff5d5d', '#ffd25a', '#4fe394', '#62c6ff', '#ffffff'],
  rare: '#8fd0ff',
  gold: '#ffd25a',
  goldDeep: '#ffab1f'
} as const
