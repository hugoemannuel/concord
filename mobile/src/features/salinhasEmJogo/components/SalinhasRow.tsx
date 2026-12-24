import { useRouter } from 'expo-router'
import { ConversationRow } from '../../chat/components/ConversationRow'
import { SALINHAS_PATH } from '../lib/matches'

/** Atalho do painel em cima das conversas (no desktop, a coluna da Home). */
export function SalinhasRow() {
  const router = useRouter()
  return <ConversationRow title="Salinhas em Jogo" icon="game-controller" unread={0} onPress={() => router.push(SALINHAS_PATH)} />
}
