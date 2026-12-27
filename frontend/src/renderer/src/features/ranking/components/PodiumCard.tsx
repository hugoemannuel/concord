import { useHoverActive } from '../../../shared/hooks/useHoverActive'
import { useRankArt } from '../hooks/useRankPlate'
import type { PodiumSlot } from '../lib/ranking'
import PodiumMiniProfile from './PodiumMiniProfile'
import PodiumStep from './PodiumStep'
import { PersonArt } from './RankArt'

// No celular (1 coluna) o 1º aparece no topo; em md+ (3 colunas) segue 2º · 1º · 3º.
const ORDER: Record<PodiumSlot['place'], string> = {
  1: 'order-1 md:order-2',
  2: 'order-2 md:order-1',
  3: 'order-3 md:order-3'
}

function PodiumCard({ slot, isMe = false }: { slot: PodiumSlot; isMe?: boolean }): React.JSX.Element {
  const { entry, place } = slot
  const hover = useHoverActive()
  const art = useRankArt(entry)
  return (
    <li {...hover.bind} className={`flex min-w-0 flex-col justify-end ${ORDER[place]}`}>
      <PodiumMiniProfile slot={slot} isMe={isMe} active={hover.active} />
      <PodiumStep
        place={place}
        attached
        art={art && <PersonArt art={art} active={hover.active} step />}
      />
    </li>
  )
}

export default PodiumCard
