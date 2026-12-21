import { useState } from 'react'
import type { Message } from '../../chat/api/messages'
import type { MessageMenuAction } from '../../chat/lib/messageMenu'
import { useOpenRoom } from './useOpenRoom'

/** Os itens de tópico do menu da mensagem: criar um a partir dela ou abrir o que ela já abriu. */
export function useTopicMenu() {
  const { openTopic } = useOpenRoom()
  const [source, setSource] = useState<Message | null>(null)
  return {
    /** A mensagem de que se está criando um tópico (a folha com o nome fica aberta). */
    source,
    close: () => setSource(null),
    /** Trata a ação se for de tópico; false = é das outras. */
    run: (message: Message, action: MessageMenuAction): boolean => {
      if (action === 'create-topic') setSource(message)
      else if (action === 'open-topic' && message.topic) openTopic(message.topic)
      else return false
      return true
    }
  }
}
