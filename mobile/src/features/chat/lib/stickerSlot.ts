import { hasRichContent } from '../../botMessages/lib/richMessage'
import type { Message } from '../api/messages'

/** Nada que dê para mostrar na mensagem: sobra o aviso no lugar dela. */
function isEmpty(m: Message): boolean {
  return !m.content && !m.gif_url && !m.attachments?.length && !m.poll && !m.view_once && !m.call_invite && !m.system_kind && !hasRichContent(m)
}

/** O aviso "Figurinha indisponível": a figurinha foi apagada, ou a mensagem ficou sem nada (a regra do desktop). */
export function stickerUnavailable(message: Message): boolean {
  if (message.sticker || message.deleted_sticker_name) return false
  return Boolean(message.sticker_id) || isEmpty(message)
}
