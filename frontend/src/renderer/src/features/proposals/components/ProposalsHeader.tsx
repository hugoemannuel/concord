import { createPortal } from 'react-dom'
import { useNavigate } from 'react-router-dom'
import Button from '../../../shared/ui/Button'
import { ChangelogIcon, DiamondIcon, PlusIcon } from '../../../shared/ui/icons'
import GithubUsernameButton from './GithubUsernameButton'

/**
 * Ações do quadro: usuário do GitHub (time tech), recusadas, novidades e nova
 * proposta. Com `slot` (o cabeçalho da página) entram na mesma linha das abas;
 * sem ele, viram um cabeçalho próprio.
 */
function ProposalsHeader({
  slot,
  isTech,
  showRejected,
  rejectedCount,
  onToggleRejected,
  onCreate
}: {
  slot?: HTMLElement | null
  isTech: boolean
  showRejected: boolean
  rejectedCount: number
  onToggleRejected: () => void
  onCreate: () => void
}): React.JSX.Element {
  const navigate = useNavigate()
  const actions = (
    <>
      {isTech && <GithubUsernameButton />}
      <Button variant="ghost" size="sm" aria-pressed={showRejected} onClick={onToggleRejected}>
        {showRejected ? 'Ocultar recusadas' : `Ver recusadas (${rejectedCount})`}
      </Button>
      <Button variant="ghost" size="sm" icon={ChangelogIcon} onClick={() => navigate('/changelog')}>
        Novidades
      </Button>
      <Button variant="contrast" size="sm" icon={PlusIcon} onClick={onCreate}>
        Nova proposta
      </Button>
    </>
  )
  if (slot) return createPortal(actions, slot)
  return (
    <header className="flex shrink-0 flex-wrap items-center gap-2 border-b border-subtle px-4 py-3">
      <DiamondIcon className="size-6 text-brand" />
      <span className="mr-auto text-ds-md font-bold text-strong">Propostas</span>
      {actions}
    </header>
  )
}

export default ProposalsHeader
