import type { Aviso } from '../api/avisos'
import ConfirmAvisoModal from './ConfirmAvisoModal'

/** O que está esperando confirmação na tela de avisos. */
export type PendingAction = { kind: 'send'; title: string } | { kind: 'end'; aviso: Aviso }

interface ConfirmationsProps {
  pending: PendingAction | null
  onDismiss(): void
  onSend(): void
  onEnd(aviso: Aviso): void
}

/**
 * Fecha antes de agir: o aviso enviado abre na tela de quem enviou também, e a
 * confirmação fechando depois levaria o foco para trás dele.
 */
function AvisoConfirmations({ pending, onDismiss, onSend, onEnd }: ConfirmationsProps): React.JSX.Element | null {
  if (!pending) return null
  if (pending.kind === 'send') {
    return (
      <ConfirmAvisoModal
        title="Enviar para todo mundo?"
        confirmLabel="Enviar agora"
        onCancel={onDismiss}
        onConfirm={() => {
          onDismiss()
          onSend()
        }}
      >
        O aviso <span className="font-semibold text-strong">“{pending.title}”</span> aparece agora para quem está online
        e, para o resto, ao abrir o app. Não dá para editar depois de enviado.
      </ConfirmAvisoModal>
    )
  }
  return (
    <ConfirmAvisoModal
      title="Encerrar o aviso?"
      confirmLabel="Encerrar aviso"
      onCancel={onDismiss}
      onConfirm={() => {
        onDismiss()
        onEnd(pending.aviso)
      }}
    >
      Quem ainda não viu <span className="font-semibold text-strong">“{pending.aviso.title}”</span> não vai ver mais. Não
      dá para colocar no ar de novo.
    </ConfirmAvisoModal>
  )
}

export default AvisoConfirmations
