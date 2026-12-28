// Cópia adaptada do desktop (frontend/src/renderer/src/features/plugins/lib/bridge/theme.ts): o tema não muda com o app aberto (ADR 0134).
import { colors, isLightTheme, type ColorName } from '../../../../shared/theme/tokens'
import type { PluginTheme } from './protocol'

/** Nome no plugin (--salinha-<nome>) → token do app. */
const TOKENS: Record<string, ColorName> = {
  fundo: 'bgPrimary',
  cartao: 'bgSurface',
  texto: 'textStrong',
  'texto-fraco': 'textMuted',
  borda: 'borderNormal',
  destaque: 'brand',
  sucesso: 'green',
  perigo: 'textDanger'
}

/** As cores do tema em vigor, para o plugin combinar com o app. */
export function readPluginTheme(): PluginTheme {
  const cores: Record<string, string> = { 'destaque-texto': colors.white }
  for (const [name, token] of Object.entries(TOKENS)) cores[name] = colors[token]
  return { modo: isLightTheme ? 'claro' : 'escuro', cores }
}
