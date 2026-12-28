import { createContext, useContext } from 'react'
import type { TextStyle } from 'react-native'
import type { Message } from '../../api/messages'
import type { MemberProfile } from '../../../memberProfiles/lib/memberProfile'
import type { MemberLook } from '../../../servers/lib/roleLook'
import type { MentionLabels } from '../../lib/mentions'

/** O que o texto de cada linha precisa da sala: nomes das menções, cores dos cargos, a cor e o ícone dos autores e se a mensagem me menciona. */
export interface MessageTextInfo {
  labels: MentionLabels
  roleColors: Record<string, string | undefined>
  /** Cor e ícone que os cargos dão a cada autor (só em canal). */
  looks?: Map<string, MemberLook>
  /** Quem tem um perfil próprio neste servidor (foto e moldura de lá). */
  profiles?: Record<string, MemberProfile>
  mentionsMe: (message: Message) => boolean
  /** A cor de texto que o servidor escolheu no fundo dele. */
  ink?: TextStyle
}

export const MessageTextContext = createContext<MessageTextInfo | null>(null)

/** Fora do chat (prévias, testes): o @nick como veio e sem destaque. */
export const useMessageTextInfo = (): MessageTextInfo | null => useContext(MessageTextContext)
