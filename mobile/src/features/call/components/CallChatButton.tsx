import { router } from 'expo-router'
import { IconButton } from '../../../shared/ui/IconButton'
import { useCallSessionStore } from '../store/callSessionStore'

/**
 * Chat do canal de voz (o "Text in Voice" do desktop): as mensagens são as do próprio canal, na mesma tela de
 * conversa dos canais de texto. A chamada segue por baixo, como ao minimizar.
 */
export function CallChatButton() {
  const channelId = useCallSessionStore((s) => s.channelId)
  const serverId = useCallSessionStore((s) => s.serverId)
  const name = useCallSessionStore((s) => s.name)
  if (!channelId || !serverId) return null
  return <IconButton icon="chatbubble-outline" label="Chat do canal" onPress={() => router.push({ pathname: '/canal/[channelId]', params: { channelId, name, serverId } })} />
}
