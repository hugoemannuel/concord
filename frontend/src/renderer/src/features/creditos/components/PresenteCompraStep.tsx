import Button from '../../../shared/ui/Button'
import type { CreditsView } from '../api/creditos'
import { useRecargaPolling } from '../hooks/useRecargaPolling'
import { buyBackTo } from '../lib/transferir'
import { useCreditosStore, type RecargaStep } from '../store/creditosStore'
import { RecargaStepContent } from './RecargaModal'

interface Props {
  view: CreditsView
  /** De volta a "Como você quer enviar?". */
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

/**
 * "Comprar créditos para…": os passos da recarga de presente (pagamento →
 * moeda → aguardando → recebido), com o valor e o amigo já escolhidos.
 */
function PresenteCompraStep({ view, onBack, onClose }: Props): React.JSX.Element {
  const s = useCreditosStore()
  useRecargaPolling(s.step)
  return (
    <div className="flex flex-col gap-4">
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

export default PresenteCompraStep
