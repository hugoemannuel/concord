import { createContext, useContext } from 'react'
import type { Message } from '../api/messages'

/**
 * O que cada linha do chat precisa para as ações da mensagem, sem passar por MessageList: quem sou eu, se posso
 * reagir, qual mensagem está em destaque e os toques (segurar abre o menu, chips, citação da resposta).
 */
export interface MessageRowActions {
  meId: string | undefined
  canReact: boolean
  /** Mensagem em destaque (menu aberto, respondendo, editando ou alvo de um "ir para"). */
  highlightedId: string | null
  openMenu: (message: Message) => void
  /** Arrastar a mensagem para a esquerda responde; null = não posso escrever aqui. */
  swipeReply: ((message: Message) => void) | null
  toggleReaction: (message: Message, emoji: string) => void
  addReaction: (message: Message) => void
  jumpTo: (messageId: string) => void
  /** A mensagem carregada com esse id (a prévia da resposta mostra o anexo da original). */
  findMessage: (messageId: string) => Message | undefined
  /** O X do cartão de prévia (só na mensagem do autor): tira as prévias para todo mundo. */
  removeEmbeds: (message: Message) => Promise<void>
  /** Enquete: votar (lista vazia tira o voto) e encerrar (autor ou moderação). */
  votePoll: (message: Message, answerIds: number[]) => Promise<void>
  endPoll: (message: Message) => Promise<void>
  /** Apagar dos outros e encerrar a enquete dos outros (MANAGE_MESSAGES). */
  canModerate: boolean
}

export const MessageRowContext = createContext<MessageRowActions | null>(null)

/** Fora do chat (testes, prévias) não há ações: a linha só mostra a mensagem. */
export const useMessageRow = (): MessageRowActions | null => useContext(MessageRowContext)
