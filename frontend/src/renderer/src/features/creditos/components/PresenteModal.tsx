import Modal from '../../../shared/ui/Modal'
import type { CreditsView } from '../api/creditos'
import type { PickedFriend } from '../lib/presente'
import { useCreditosStore } from '../store/creditosStore'
import { usePresenteStore, type PresenteStep } from '../store/presenteStore'
import PresenteCompraStep from './PresenteCompraStep'
import PresenteForm from './PresenteForm'

export interface PresenteStepProps {
  view: CreditsView
  step: PresenteStep
  friend: PickedFriend | null
  amountCents: number
  message: string
  error: string | null
  onPick(friend: PickedFriend | null): void
  /** Formulário → a compra para o amigo. */
  onChoose(cents: number, message: string): void
  onClose(): void
  /** O passo "buy": os passos da recarga de presente (ligados ao creditosStore). */
  buyContent?: React.ReactNode
}

/** O passo atual: o formulário ou a compra para o amigo. */
export function PresenteStepContent(p: PresenteStepProps): React.JSX.Element {
  if (p.friend && p.step === 'buy') return <>{p.buyContent}</>
  return (
    <PresenteForm
      view={p.view}
      friend={p.friend}
      amountCents={p.amountCents}
      message={p.message}
      error={p.error}
      onPick={p.onPick}
      onChoose={p.onChoose}
    />
  )
}

/** A janela com o passo atual. Esc, o X e o fundo fecham. */
export function PresenteDialog(p: PresenteStepProps): React.JSX.Element {
  return (
    <Modal open title="Enviar presente" onClose={p.onClose}>
      <PresenteStepContent {...p} />
    </Modal>
  )
}

/** A janela "Enviar presente", ligada ao store. Esc fecha e o foco volta ao botão. */
function PresenteModal(): React.JSX.Element | null {
  const s = usePresenteStore()
  const view = useCreditosStore((c) => c.view)
  if (!view) return null
  return (
    <PresenteDialog
      view={view}
      step={s.step}
      friend={s.friend}
      amountCents={s.amountCents}
      message={s.message}
      error={s.error}
      onPick={s.pickFriend}
      onChoose={s.choose}
      onClose={s.hide}
      buyContent={
        s.friend && (
          <PresenteCompraStep
            view={view}
            friend={s.friend}
            amountCents={s.amountCents}
            onBack={s.back}
            onClose={s.hide}
          />
        )
      }
    />
  )
}

export default PresenteModal
