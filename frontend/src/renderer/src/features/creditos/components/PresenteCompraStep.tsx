import Button from '../../../shared/ui/Button'
import type { CreditsView } from '../api/creditos'
import { useRecargaPolling } from '../hooks/useRecargaPolling'
import { buyBackTo, giftSummary, type PickedFriend } from '../lib/presente'
import { useCreditosStore, type RecargaStep } from '../store/creditosStore'
import { RecargaStepContent } from './RecargaModal'

interface Props {
  view: CreditsView
  friend: PickedFriend
  amountCents: number
  /** De volta à "Como você quer enviar?". */
  onBack(): void
  /** Fecha a janela do presente (e esquece a recarga). */
  onClose(): void
}

/**
 * Antes de criar a cobrança dá para voltar e trocar a forma de pagar; da
 * espera também (a recarga segue pendente na lista).
 */
const canGoBack = (step: RecargaStep): boolean =>
  step === 'method' || step === 'coin' || step === 'waiting'

type CreditosState = ReturnType<typeof useCreditosStore.getState>

/**
 * A compra para o amigo: o resumo (para quem, quantos pontos e quanto
 * custa) e os passos da recarga de presente (pagamento → moeda → aguardando
 * → recebido), com os pontos e o amigo já escolhidos. Sem store: o estado
 * da compra vem em `s`.
 */
export function PresenteCompraBody({
  view,
  friend,
  amountCents,
  onBack,
  onClose,
  s
}: Props & { s: CreditosState }): React.JSX.Element {
  return (
    <div className="flex flex-col gap-4">
      {s.step !== 'paid' && (
        <p className="break-words text-ds-sm font-medium tabular-nums text-strong">
          {giftSummary(amountCents, friend.name)}
        </p>
      )}
      <RecargaStepContent
        view={view}
        step={s.step}
        method={s.method}
        amountCents={s.amountCents}
        coins={s.coins}
        topUp={s.topUp}
        busy={s.busy}
        error={s.error}
        giftName={s.giftTo?.name}
        onMethod={s.chooseMethod}
        onAmount={s.chooseAmount}
        onCoin={(code) => void s.start(code)}
        onReopen={s.reopen}
        onClose={onClose}
      />
      {canGoBack(s.step) && (
        <Button
          variant="ghost"
          size="sm"
          className="self-start"
          onClick={buyBackTo(view, s.step) === 'method' ? s.back : onBack}
        >
          Voltar
        </Button>
      )}
    </div>
  )
}

/** A compra para o amigo, ligada ao creditosStore (e à consulta da espera). */
function PresenteCompraStep(props: Props): React.JSX.Element {
  const s = useCreditosStore()
  useRecargaPolling(s.step)
  return <PresenteCompraBody {...props} s={s} />
}

export default PresenteCompraStep
