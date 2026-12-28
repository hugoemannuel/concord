// Cópia do desktop (frontend/src/renderer/src/features/serverprofile/lib/themeCustom.ts): mantenha os dois iguais.
// As edições do fundo do servidor no rascunho: o fundo pronto, a imagem e o que
// foi feito à mão (ADR 0148). Puro.

import type { ServerTheme, ServerThemeCustom } from '../api/serverProfile'

/** O fundo de um servidor que nunca escolheu nada (o mesmo padrão do backend). */
export const DEFAULT_SERVER_THEME: ServerTheme = { starter: '', image: '', dim: 50 }

export function withCustom(theme: ServerTheme, patch: Partial<ServerThemeCustom>): ServerTheme {
  return { ...theme, custom: { ...theme.custom, ...patch } }
}

/** Um fundo pronto entra com as cores dele; o ajuste da imagem continua. */
export function pickStarter(theme: ServerTheme, starter: string): ServerTheme {
  const { blur, position } = theme.custom ?? {}
  return { ...theme, starter, custom: { blur, position } }
}

export function removeImage(theme: ServerTheme): ServerTheme {
  return { ...withCustom(theme, { blur: undefined, position: undefined }), image: '' }
}

/** O feito à mão numa ordem fixa, com o ausente e o vazio iguais. */
function customKey({ colors = [], angle = 0, border = '', text = '', blur = 0, position = '' }: ServerThemeCustom): unknown[] {
  return [colors, colors.length > 1 ? angle : 0, border, text, blur, position]
}

const themeKey = (t: ServerTheme): string => JSON.stringify([t.starter, t.image, t.dim, customKey(t.custom ?? {})])

export const sameTheme = (a: ServerTheme, b: ServerTheme): boolean => themeKey(a) === themeKey(b)

/** O que vai no salvar: a parte feita à mão sempre junto, porque sem ela o servidor mantém a antiga. */
export const themeForSave = (theme: ServerTheme): ServerTheme => ({ ...theme, custom: theme.custom ?? {} })
