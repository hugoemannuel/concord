import { combine, has, Perm } from '../../servers/lib/permissions'
import { NO_SLOWMODE, type SlowmodeRule } from './slowmode'

// O que a pessoa pode escrever na sala (porte de chat/lib/chatPermissions e dmAccess do desktop). Só mostra ou
// esconde: quem decide é o servidor.

export interface WriteAccess {
  /** Aviso no lugar do campo de mensagem; null = pode escrever. */
  disabledReason: string | null
  /** Anexos e áudio gravado (ATTACH_FILES). */
  canAttach: boolean
  /** Mandar /tts (SEND_TTS_MESSAGES). */
  canSendTTS: boolean
  slowmode: SlowmodeRule
}

/** DM e grupo, ou canal cujos cargos ainda não chegaram: tudo liberado, e o servidor recusa o que não puder. */
export const OPEN_ACCESS: WriteAccess = { disabledReason: null, canAttach: true, canSendTTS: true, slowmode: NO_SLOWMODE }

export function channelWriteAccess(perms: number, { slowmodeSeconds = 0, isTopic = false }: { slowmodeSeconds?: number; isTopic?: boolean } = {}): WriteAccess {
  return {
    disabledReason: has(perms, Perm.SEND_MESSAGES) ? null : `Você não tem permissão para enviar mensagens neste ${isTopic ? 'tópico' : 'canal'}.`,
    canAttach: has(perms, combine(Perm.SEND_MESSAGES, Perm.ATTACH_FILES)),
    canSendTTS: has(perms, combine(Perm.SEND_MESSAGES, Perm.SEND_TTS_MESSAGES)),
    slowmode: { seconds: slowmodeSeconds, exempt: has(perms, Perm.MANAGE_MESSAGES) || has(perms, Perm.MANAGE_CHANNELS) }
  }
}

const BOT_DM_NOTICE = 'O Salinha Bot só manda avisos; não dá para responder.'
const BLOCKED_NOTICE = 'Você bloqueou esta pessoa. Desbloqueie para mandar mensagens.'

/** A DM com o nosso bot é só leitura; pessoa bloqueada não recebe mensagem. */
export function dmWriteAccess({ withBot, blocked }: { withBot: boolean; blocked: boolean }): WriteAccess {
  if (withBot) return { ...OPEN_ACCESS, disabledReason: BOT_DM_NOTICE }
  return blocked ? { ...OPEN_ACCESS, disabledReason: BLOCKED_NOTICE } : OPEN_ACCESS
}
