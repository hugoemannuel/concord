import Modal from '../../../shared/ui/Modal'
import type { CreditsView } from '../api/creditos'
import type { PickedFriend } from '../lib/presente'
import { useCreditosStore } from '../store/creditosStore'
import { usePresenteStore, type PresenteStep } from '../store/presenteStore'
import PresenteCompraStep from './PresenteCompraStep'
import { ConfirmStep, DoneStep } from './PresenteEnvioSteps'
import PresenteForm from './PresenteForm'
import PresentePagamentoStep from './PresentePagamentoStep'

export interface PresenteStepProps {
  view: CreditsView
  step: PresenteStep
  friend: PickedFriend | null
  amountCents: number
  message: string
  busy: boolean
  error: string | null
  onPick(friend: PickedFriend | null): void
  /** Formulário → como enviar. */
  onChoose(cents: number, message: string): void
  /** "Usar meus pontos". */
  onOwn(): void
  /** "Comprar pontos para…". */
  onBuy(): void
  onBack(): void
  onSend(): void
  onClose(): void
  /** O passo "buy": os passos da recarga de presente (ligados ao creditosStore). */
  buyContent?: React.ReactNode
}

/** O passo atual: formulário → como enviar → confirmação → enviado, ou a compra. */
export function PresenteStepContent(p: PresenteStepProps): React.JSX.Element {
  const friend = p.friend
  if (friend && p.step === 'done') return <DoneStep name={friend.name} onClose={p.onClose} />
  if (friend && p.step === 'confirm') return <ConfirmStep {...p} friend={friend} />
  if (friend && p.step === 'buy') return <>{p.buyContent}</>
  if (friend && p.step === 'pay') {
    return (
      <PresentePagamentoStep
        view={p.view}
        friend={friend}
        amountCents={p.amountCents}
        onOwn={p.onOwn}
        onBuy={p.onBuy}
        onBack={p.onBack}
      />
    )
  }
  return (
    <PresenteForm
      view={p.view}
      friend={friend}
      amountCents={p.amountCents}
      message={p.message}
      error={p.error}
      onPick={p.onPick}
      onChoose={p.onChoose}
    />
  )
}

/**
 * A janela com o passo atual. Esc, o X e o fundo fecham, menos enquanto
 * envia do saldo (fechar no meio deixaria a resposta sem dono).
 */
export function PresenteDialog(p: PresenteStepProps): React.JSX.Element {
  return (
    <Modal open title="Enviar presente" onClose={p.busy ? undefined : p.onClose}>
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
      busy={s.busy}
      error={s.error}
      onPick={s.pickFriend}
      onChoose={s.choose}
      onOwn={() => s.review(s.amountCents, s.message)}
      onBuy={s.buy}
      onBack={s.back}
      onSend={() => void s.send()}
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
