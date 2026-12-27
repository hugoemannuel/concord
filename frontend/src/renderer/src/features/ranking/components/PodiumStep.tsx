import type { ReactNode } from 'react'
import { positionLabel, type PodiumSlot } from '../lib/ranking'

// Altura do degrau e cor do número, por colocação.
const PLACE = {
  1: { height: 'h-24', text: 'text-warning' },
  2: { height: 'h-16', text: 'text-secondary' },
  3: { height: 'h-12', text: 'text-warning/70' }
} as const

/** O degrau do pódio, com a arte de quem está nele (se tiver) e o número por cima. */
function PodiumStep({ place, art }: { place: PodiumSlot['place']; art: ReactNode | null }): React.JSX.Element {
  const look = PLACE[place]
  return (
    <div
      className={`relative isolate flex w-full items-center justify-center rounded-t-lg bg-fg/5 text-ds-xl font-bold ${look.height} ${art ? 'text-white' : look.text}`}
      aria-label={`${place}º lugar`}
    >
      {art}
      {positionLabel(place)}
    </div>
  )
}

export default PodiumStep
