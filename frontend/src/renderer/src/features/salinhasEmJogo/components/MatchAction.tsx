import { Link } from 'react-router-dom'
import Button from '../../../shared/ui/Button'
import { CheckIcon, HeadsetIcon } from '../../../shared/ui/icons'
import type { MatchView } from '../api/salinhas'
import type { MatchActions } from '../hooks/useMatchActions'
import { cardAction, matchPath, type Viewer } from '../lib/matches'

/** O rodapé do cartão: o que a pessoa pode fazer com a partida agora. */
function MatchAction({
  match,
  viewer,
  actions,
  inDetail = false
}: {
  match: MatchView
  viewer: Viewer
  actions: MatchActions
  /** Na tela da partida: sem o link "Ver partida". */
  inDetail?: boolean
}): React.JSX.Element | null {
  const action = cardAction(match, viewer)
  const busy = actions.busy === match.id
  switch (action.kind) {
    case 'claim':
      return (
        <Button
          variant="contrast"
          size="lg"
          loading={busy}
          onClick={() => actions.claim(match, action.side)}
        >
          {match.audience === 'server'
            ? 'Entrar no time'
            : match.kind === 'vagas'
              ? 'Aceitar vaga'
              : 'Pegar um lugar'}
        </Button>
      )
    case 'accept':
      return (
        <Button
          variant="contrast"
          size="lg"
          loading={busy}
          onClick={() => actions.accept(match, action.serverId)}
        >
          Aceitar desafio
        </Button>
      )
    case 'mine':
      return (
        <div className="flex flex-wrap items-center gap-2">
          <span className="flex min-h-11 flex-1 items-center gap-2 rounded-lg bg-success/15 px-3 text-ds-sm font-semibold text-success">
            <CheckIcon size={16} />
            Você está nessa
          </span>
          <Button
            variant="secondary"
            size="lg"
            icon={HeadsetIcon}
            onClick={() => actions.joinCall(match)}
          >
            Entrar na call
          </Button>
        </div>
      )
    case 'needsManager':
      return (
        <p className="text-ds-sm text-secondary">
          Quem gerencia o seu servidor aceita o desafio. Depois, o time confirma.
        </p>
      )
    default:
      if (inDetail) {
        return action.kind === 'full' ? (
          <p className="text-ds-sm font-semibold text-muted">Time completo</p>
        ) : null
      }
      return (
        <Link
          to={matchPath(match.id)}
          className="focus-ring flex min-h-11 items-center justify-center rounded-md bg-fg/10 px-4 text-ds-sm font-medium text-strong hover:bg-fg/15"
        >
          {action.kind === 'full' ? 'Time completo · ver partida' : 'Ver partida'}
        </Link>
      )
  }
}

export default MatchAction
