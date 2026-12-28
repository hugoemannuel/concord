import { usePathname } from 'expo-router'
import { useCallSessionStore } from '../../call/store/callSessionStore'
import { useCastigoLive } from '../hooks/useCastigoLive'
import { CastigoVoteCard } from './CastigoVoteCard'

function LiveVote({ serverId, callId }: { serverId: string; callId: string }) {
  useCastigoLive(serverId, callId)
  return <CastigoVoteCard serverId={serverId} callId={callId} />
}

/** Votação de castigo da chamada em que estou, com o app em qualquer outra tela (a da chamada já mostra a dela). */
export function CastigoHost() {
  const serverId = useCallSessionStore((s) => s.serverId)
  const callId = useCallSessionStore((s) => s.callId)
  const covered = ['/chamada', '/tela-cheia'].includes(usePathname())
  return serverId && callId && !covered ? <LiveVote serverId={serverId} callId={callId} /> : null
}
