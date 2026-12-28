import { colors } from '../../../shared/theme/tokens'
import type { ServerTheme } from '../api/serverProfile'
import { serverBackdrop, type ServerBackdropLook } from './serverBackdrop'

const MINE = { background: colors.bgPrimary, text: colors.textMuted, body: colors.textSecondary }
const known = new WeakMap<ServerTheme, ServerBackdropLook | null>()

/** O fundo do servidor nas cores deste aparelho. Guardado: cada canal e mensagem da lista pergunta por ele. */
export function lookOfTheme(theme: ServerTheme | undefined): ServerBackdropLook | null {
  if (!theme) return null
  const saved = known.get(theme)
  if (saved !== undefined) return saved
  const look = serverBackdrop(theme, MINE)
  known.set(theme, look)
  return look
}
