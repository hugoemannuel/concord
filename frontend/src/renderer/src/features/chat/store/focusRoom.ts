import { isChatRoomOpen, useChatStore } from './chatStore'

/**
 * Com o tópico ao lado do canal há dois chats na tela: a sala ativa é aquela em
 * que a pessoa está mexendo (vale para o seletor de emoji e o de arquivos).
 */
export function focusRoom(room: string): void {
  if (useChatStore.getState().activeRoom === room || !isChatRoomOpen(room)) return
  useChatStore.setState({ activeRoom: room })
}
