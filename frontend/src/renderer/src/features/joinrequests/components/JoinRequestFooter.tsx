import Button from '../../../shared/ui/Button'
import { ClockIcon } from '../../../shared/ui/icons'
import type { JoinActionView } from '../lib/joinStatus'

interface Props {
  view: JoinActionView | null
  busy: boolean
  onRequest: () => void
  onCancel: () => void
}

/** Rodapé do perfil do servidor: pedir para entrar, pedido enviado ou recusado. */
function JoinRequestFooter({ view, busy, onRequest, onCancel }: Props): React.JSX.Element | null {
  if (!view) return null
  if (view.kind === 'request') {
    return (
      <Button variant="contrast" size="lg" className="w-full" loading={busy} onClick={onRequest}>
        Pedir para entrar
      </Button>
    )
  }
  if (view.kind === 'declined') {
    return <p className="text-ds-sm text-secondary">{view.text}</p>
  }
  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <span className="flex items-center gap-2 text-ds-sm text-success">
        <ClockIcon size={16} />
        Pedido enviado
      </span>
      <Button variant="ghost" loading={busy} onClick={onCancel}>
        Cancelar pedido
      </Button>
    </div>
  )
}

export default JoinRequestFooter
