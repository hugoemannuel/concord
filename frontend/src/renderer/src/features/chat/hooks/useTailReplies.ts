import { useInteractionStore } from '../../botMessages/store/interactionStore'
import { tailKey } from '../../botMessages/lib/tailKey'
import { useMusicStore } from '../../music/store/musicStore'

/** Muda quando muda o que está no fim da lista e só eu vejo (Maestro, bots): o chat rola até lá. */
export function useTailReplies(): number {
  const music = useMusicStore((s) => s.ephemeral.length)
  const bots = useInteractionStore(tailKey)
  return music + bots
}
