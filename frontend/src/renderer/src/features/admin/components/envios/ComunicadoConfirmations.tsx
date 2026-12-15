import { REPEAT_WINDOW_MINUTES, type ComunicadoDraft } from '../../lib/envios/comunicado'
import type { PendingSend } from '../../lib/envios/comunicadoTab'
import ConfirmSendModal from './ConfirmSendModal'

interface ConfirmationsProps {
  pending: PendingSend | null
  draft: ComunicadoDraft
  accounts: number
  onConfirm(kind: PendingSend): void
  onCancel(): void
}

function Preview({ text }: { text: string }): React.JSX.Element {
  return <p className="line-clamp-4 whitespace-pre-wrap rounded-lg bg-fg/5 p-3 text-normal">{text.trim()}</p>
}

/** As confirmações antes de mandar: todas as contas (digitando o número), a lista e o repetido. */
function ComunicadoConfirmations({ pending, draft, accounts, onConfirm, onCancel }: ConfirmationsProps): React.JSX.Element | null {
  if (pending === 'all') {
    return (
      <ConfirmSendModal
        title="Mandar para todas as contas?"
        confirmLabel={`Mandar para ${accounts} contas`}
        typeToConfirm={accounts}
        danger
        onConfirm={() => onConfirm('all')}
        onCancel={onCancel}
      >
        <Preview text={draft.text} />
        <p>
          Vai para a DM de <span className="font-semibold text-strong">{accounts} contas</span>, com notificação, em nome
          do Salinha Bot. Depois de enviado, não dá para apagar.
        </p>
      </ConfirmSendModal>
    )
  }
  if (pending === 'list') {
    const names = draft.picked.map((a) => a.display_name || a.username).join(', ')
    return (
      <ConfirmSendModal
        title={draft.picked.length === 1 ? 'Mandar para 1 pessoa?' : `Mandar para ${draft.picked.length} pessoas?`}
        confirmLabel="Mandar"
        onConfirm={() => onConfirm('list')}
        onCancel={onCancel}
      >
        <Preview text={draft.text} />
        <p>
          Vai para a DM de <span className="font-semibold text-strong">{names}</span>, com notificação.
        </p>
      </ConfirmSendModal>
    )
  }
  if (pending === 'repeat') {
    return (
      <ConfirmSendModal
        title="Mandar de novo para todas as contas?"
        confirmLabel="Mandar de novo"
        danger
        onConfirm={() => onConfirm('repeat')}
        onCancel={onCancel}
      >
        <p>
          Esse mesmo texto já foi para todas as contas há menos de {REPEAT_WINDOW_MINUTES} minutos. Quem já recebeu vai
          receber de novo.
        </p>
      </ConfirmSendModal>
    )
  }
  return null
}

export default ComunicadoConfirmations
