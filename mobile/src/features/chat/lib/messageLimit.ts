/** Letras que cabem numa mensagem: o mesmo limite do servidor (MaxMessageLength, backend/internal/message/attachment.go). */
export const MAX_MESSAGE_CHARS = 4000

/** A partir daqui o contador aparece: antes ele só ocuparia espaço. */
const SHOW_FROM = MAX_MESSAGE_CHARS - 200

/** Contador do campo ("3980/4000"); null = ainda longe do limite. */
export function charCounter(text: string): { label: string; over: boolean } | null {
  if (text.length < SHOW_FROM) return null
  return { label: `${text.length}/${MAX_MESSAGE_CHARS}`, over: text.length > MAX_MESSAGE_CHARS }
}
