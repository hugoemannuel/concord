import Button from '../../../shared/ui/Button'
import Modal from '../../../shared/ui/Modal'
import type { CreditsView } from '../api/creditos'
import { confirmText, giftSentText, type PickedFriend } from '../lib/transferir'
import { useCreditosStore } from '../store/creditosStore'
import { usePresenteStore, type PresenteStep } from '../store/presenteStore'
import PresenteCompraStep from './PresenteCompraStep'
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
  /** "Usar meus créditos". */
  onOwn(): void
  /** "Comprar créditos para…". */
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

function DoneStep({ name, onClose }: { name: string; onClose(): void }): React.JSX.Element {
  return (
    <div className="flex flex-col gap-4">
      <p aria-live="polite" className="text-ds-md font-semibold text-strong">
        {giftSentText(name)}
      </p>
      <Button size="lg" className="w-full" onClick={onClose}>
        Fechar
      </Button>
    </div>
  )
}

function ConfirmStep(p: PresenteStepProps & { friend: PickedFriend }): React.JSX.Element {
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
      buyContent={<PresenteCompraStep view={view} onBack={s.back} onClose={s.hide} />}
    />
  )
}

export default PresenteModal
