import { useInteractionStore } from '../../botMessages/store/interactionStore'
import { useMusicStore } from '../../music/store/musicStore'

/** Quantas respostas que só eu vejo (Maestro, bots) estão no fim da lista: mudou, o chat rola até elas. */
export function useTailReplies(): number {
  const music = useMusicStore((s) => s.ephemeral.length)
  const bots = useInteractionStore((s) => s.replies.length + s.pending.length)
  return music + bots
}
