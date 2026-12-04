import { createContext, useContext } from 'react'
import type { Message } from '../../api/messages'
import type { MentionLabels } from '../../lib/mentions'

/** O que o texto de cada linha precisa da sala: nomes das menções, cores dos cargos e se a mensagem me menciona. */
export interface MessageTextInfo {
  labels: MentionLabels
  roleColors: Record<string, string | undefined>
  mentionsMe: (message: Message) => boolean
}

export const MessageTextContext = createContext<MessageTextInfo | null>(null)

/** Fora do chat (prévias, testes): o @nick como veio e sem destaque. */
export const useMessageTextInfo = (): MessageTextInfo | null => useContext(MessageTextContext)
