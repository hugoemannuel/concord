import Button from '../../../shared/ui/Button'
import { PollIcon } from '../../../shared/ui/icons'
import { HOVER_REVEAL } from '../../call/lib/hoverReveal'
import { usePalpiteChip } from '../hooks/usePalpiteChip'

interface ViewProps {
  active: boolean
  /** Pediram à pessoa para cancelar: um ponto de aviso, mesmo com o painel fechado. */
  asked?: boolean
  expanded: boolean
  onToggle: () => void
}

/**
 * Chip "Palpite" em cima do vídeo. Sem palpite ativo, só aparece com o mouse
 * no tile (no toque fica sempre); com um aberto, fica à vista e em destaque.
 */
export function PalpiteChipView({
  active,
  asked = false,
  expanded,
  onToggle
}: ViewProps): React.JSX.Element {
  return (
    <div className={`on-media rounded-md bg-black/75 ${active || expanded ? '' : HOVER_REVEAL}`}>
      <Button
        size="sm"
        variant={active ? 'primary' : 'secondary'}
        icon={PollIcon}
        aria-expanded={expanded}
        className="min-h-7 px-2"
        onClick={(e) => {
          e.stopPropagation()
          onToggle()
        }}
      >
        Palpite
        {asked && (
          <>
            <span aria-hidden="true" className="size-2 shrink-0 rounded-full bg-warning" />
            <span className="sr-only">Pediram para cancelar o palpite</span>
          </>
        )}
      </Button>
    </div>
  )
}

/** O chip de uma live, ligado ao store dos palpites e à call. */
function PalpiteChip({ sharerId }: { sharerId: string }): React.JSX.Element | null {
  const chip = usePalpiteChip(sharerId)
  if (!chip.visible) return null
  return (
    <PalpiteChipView
      active={chip.active}
      asked={chip.asked}
      expanded={chip.expanded}
      onToggle={chip.toggle}
    />
  )
}

export default PalpiteChip
