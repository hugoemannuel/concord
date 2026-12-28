import { useRouter } from 'expo-router'
import { ConversationRow } from '../../chat/components/ConversationRow'
import { SALINHAS_PATH } from '../lib/matches'
import { HomeMatches } from './HomeMatches'

/** O painel em cima das conversas e, quando há, as partidas de agora (no desktop, a coluna da Home). */
export function SalinhasRow() {
  const router = useRouter()
  return (
    <>
      <ConversationRow title="Salinhas em Jogo" icon="game-controller" unread={0} onPress={() => router.push(SALINHAS_PATH)} />
      <HomeMatches />
    </>
  )
}
