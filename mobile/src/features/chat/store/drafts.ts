import type { Message } from '../api/messages'
import type { RolePicks } from '../lib/roleMentions'
import { createRoomStore } from './roomStore'

/** Nenhum cargo escolhido (o mesmo objeto, para a sala sair do mapa quando fica vazio). */
export const NO_PICKS: RolePicks = {}

/** O texto que ficou no campo de cada sala. */
export const textDrafts = createRoomStore('')

/** A mensagem que a pessoa está respondendo em cada sala. */
export const replyDrafts = createRoomStore<Message | null>(null)

/** Cargos escolhidos na lista do "@" (handle -> id): valem enquanto o "@handle" estiver no texto. */
export const mentionPicks = createRoomStore<RolePicks>(NO_PICKS)
