import { IconButton } from '../../../shared/ui/IconButton'
import { useOpenCallChat } from '../hooks/useOpenCallChat'

/**
 * Chat do canal de voz (o "Text in Voice" do desktop): as mensagens são as do próprio canal, na mesma tela de
 * conversa dos canais de texto. A chamada segue por baixo, como ao minimizar.
 */
export function CallChatButton() {
  const openChat = useOpenCallChat()
  return openChat ? <IconButton icon="chatbubble-outline" label="Chat do canal" onPress={openChat} /> : null
}
