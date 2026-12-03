import Button from '../../../shared/ui/Button'
import Modal from '../../../shared/ui/Modal'
import type { CreditsView } from '../api/creditos'
import { confirmText, sentText, type PickedFriend } from '../lib/transferir'
import { useCreditosStore } from '../store/creditosStore'
import { useTransferirStore, type TransferirStep } from '../store/transferirStore'
import TransferirForm from './TransferirForm'

export interface TransferirStepProps {
  view: CreditsView
  step: TransferirStep
  friend: PickedFriend | null
  amountCents: number
  message: string
  busy: boolean
  error: string | null
  onPick(friend: PickedFriend | null): void
  onReview(cents: number, message: string): void
  onBack(): void
  onSend(): void
  onClose(): void
}

/** O passo atual: formulário → confirmação (sem desfazer) → enviado. */
export function TransferirStepContent(p: TransferirStepProps): React.JSX.Element {
  if (p.step === 'done' && p.friend) {
    return (
      <div className="flex flex-col gap-4">
        <p aria-live="polite" className="text-ds-md font-semibold text-strong">
          {sentText(p.amountCents, p.friend.name)}
        </p>
        <Button size="lg" className="w-full" onClick={p.onClose}>
          Fechar
        </Button>
      </div>
    )
  }
  if (p.step === 'confirm' && p.friend) return <ConfirmStep {...p} friend={p.friend} />
  return (
    <TransferirForm
      view={p.view}
      friend={p.friend}
      amountCents={p.amountCents}
      message={p.message}
      error={p.error}
      onPick={p.onPick}
      onReview={p.onReview}
    />
  )
}

function ConfirmStep(p: TransferirStepProps & { friend: PickedFriend }): React.JSX.Element {
  return (
    <div className="flex flex-col gap-4">
      <p className="text-ds-md font-semibold text-strong">
        {confirmText(p.amountCents, p.friend.name)}
      </p>
      {p.message && (
        <p className="break-words rounded-lg bg-fg/5 px-4 py-3 text-ds-sm text-normal">
          {p.message}
        </p>
      )}
      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <Button
          variant="ghost"
          size="lg"
          className="w-full sm:w-auto"
          disabled={p.busy}
          onClick={p.onBack}
        >
          Voltar
        </Button>
        <Button size="lg" className="w-full sm:w-auto" loading={p.busy} onClick={p.onSend}>
          Enviar
        </Button>
      </div>
      {p.error && (
        <p role="alert" className="text-center text-ds-sm text-danger">
          {p.error}
        </p>
      )}
    </div>
  )
}

/**
 * A janela com o passo atual. Esc, o X e o fundo fecham, menos enquanto
 * envia (fechar no meio deixaria a resposta sem dono).
 */
export function TransferirDialog(p: TransferirStepProps): React.JSX.Element {
  return (
    <Modal open title="Transferir" onClose={p.busy ? undefined : p.onClose}>
      <TransferirStepContent {...p} />
    </Modal>
  )
}

/** A janela "Transferir", ligada ao store. Esc fecha e o foco volta ao botão. */
function TransferirModal(): React.JSX.Element | null {
  const s = useTransferirStore()
  const view = useCreditosStore((c) => c.view)
  if (!view) return null
  return (
    <TransferirDialog
      view={view}
      step={s.step}
      friend={s.friend}
      amountCents={s.amountCents}
      message={s.message}
      busy={s.busy}
      error={s.error}
      onPick={s.pickFriend}
      onReview={s.review}
      onBack={s.back}
      onSend={() => void s.send()}
      onClose={s.hide}
    />
  )
}

export default TransferirModal
