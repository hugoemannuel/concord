import Button from '../../../shared/ui/Button'
import type { Palpite } from '../api/palpites'
import { cancelNotice } from '../lib/cancelamento'

interface Props {
  palpite: Palpite
  myId: string | undefined
  nameOf: (id: string) => string
  busy: boolean
  onAccept: () => void
  onRefuse: () => void
}

/**
 * O pedido de cancelamento, no topo do painel: quem foi perguntado vê quem
 * pediu e responde; quem pediu vê quantos já aceitaram; o resto só vê que
 * foi pedido. O texto fica num aviso (aria-live) sempre montado.
 */
function PalpiteCancelNotice({
  palpite,
  myId,
  nameOf,
  busy,
  onAccept,
  onRefuse
}: Props): React.JSX.Element {
  const notice = cancelNotice(palpite, myId, nameOf)
  return (
    <div
      className={
        notice
          ? 'flex flex-col gap-2 rounded-lg border border-warning/40 bg-warning/10 px-3 py-2'
          : 'contents'
      }
    >
      <p
        role="status"
        aria-live="polite"
        className={notice ? 'break-words text-ds-sm font-medium text-strong' : 'sr-only'}
      >
        {notice?.text}
      </p>
      {notice?.ask && (
        <div className="flex flex-wrap gap-2">
          <Button size="sm" variant="success" disabled={busy} onClick={onAccept}>
            Aceitar
          </Button>
          <Button size="sm" variant="secondary" disabled={busy} onClick={onRefuse}>
            Recusar
          </Button>
        </div>
      )}
    </div>
  )
}

export default PalpiteCancelNotice
