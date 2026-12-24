import { isLightTheme } from './tokens'

/** Contraste mínimo (AA) do texto colorido sobre os fundos claros do app. */
const AA = 4.5
/** Luminância do fundo claro mais escuro em que esses textos aparecem (#f2f3f5). */
const LIGHT_BG = 0.89

const linear = (v: number): number => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)

function luminance([r, g, b]: number[]): number {
  return 0.2126 * linear(r / 255) + 0.7152 * linear(g / 255) + 0.0722 * linear(b / 255)
}

/** Escurece a cor até ela ser legível como texto num fundo claro. */
export function darkenToRead(hex: string): string {
  if (!/^#[0-9a-f]{6}$/i.test(hex)) return hex
  let rgb = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16))
  while ((LIGHT_BG + 0.05) / (luminance(rgb) + 0.05) < AA) rgb = rgb.map((v) => Math.floor(v * 0.94))
  return `#${rgb.map((v) => v.toString(16).padStart(2, '0')).join('')}`
}

/** Cor de cargo, faixa ou pódio usada em texto: igual no tema escuro, escurecida no claro. */
export const legible = (hex: string): string => (isLightTheme ? darkenToRead(hex) : hex)
