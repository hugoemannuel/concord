import type { ReactNode } from 'react'
import { positionLabel, type PodiumSlot } from '../lib/ranking'

// Altura do degrau e cor do número, por colocação.
const PLACE = {
  1: { height: 'h-24', compactHeight: 'h-16', text: 'text-warning' },
  2: { height: 'h-16', compactHeight: 'h-11', text: 'text-secondary' },
  3: { height: 'h-12', compactHeight: 'h-8', text: 'text-warning/70' }
} as const

/** O degrau do pódio, com a arte de quem está nele (se tiver) e o número por cima. */
function PodiumStep({
  place,
  art,
  attached = false
}: {
  place: PodiumSlot['place']
  art: ReactNode | null
  /** Encaixado embaixo do mini-perfil do Top 3. */
  attached?: boolean
}): React.JSX.Element {
  const look = PLACE[place]
  const shape = attached
    ? `mt-1 rounded-b-xl rounded-t-md border border-subtle ${look.compactHeight}`
    : `rounded-t-lg ${look.height}`
  return (
    <div
      className={`relative isolate flex w-full items-center justify-center bg-fg/5 text-ds-xl font-bold ${shape} ${art ? 'text-white' : look.text}`}
      aria-label={`${place}º lugar`}
    >
      {art}
      {positionLabel(place)}
    </div>
  )
}

export default PodiumStep
