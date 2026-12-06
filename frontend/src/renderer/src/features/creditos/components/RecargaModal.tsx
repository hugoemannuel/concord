import Button from '../../../shared/ui/Button'
import Modal from '../../../shared/ui/Modal'
import type { Coin, CreditsView, PayMethod, TopUp } from '../api/creditos'
import { useRecargaPolling } from '../hooks/useRecargaPolling'
import { creditedPartially, partialNotice } from '../lib/creditos'
import { methodOptions } from '../lib/metodos'
import { formatPontos } from '../lib/pontos'
import { giftSentText } from '../lib/presente'
import { useCreditosStore, type RecargaStep } from '../store/creditosStore'
import RecargaAguardandoStep from './RecargaAguardandoStep'
import RecargaMetodoStep from './RecargaMetodoStep'
import RecargaMoedaStep from './RecargaMoedaStep'
import RecargaValorStep from './RecargaValorStep'

export interface RecargaStepProps {
  view: CreditsView
  step: RecargaStep
  method: PayMethod
  amountCents: number
  coins: Coin[] | null
  topUp: TopUp | null
  busy: boolean
  error: string | null
  /** Presente: o nome de quem ganhou (o "Recebido" diz para quem foi). */
  giftName?: string | null
  onMethod(method: PayMethod): void
  onAmount(cents: number): void
  onCoin(code: string): void
  onReopen(): void
  onClose(): void
}

/** O passo atual: meio → valor → moeda (cripto) → aguardando → recebido. */
export function RecargaStepContent(p: RecargaStepProps): React.JSX.Element {
  if (p.step === 'paid' && p.topUp)
    return <PaidStep topUp={p.topUp} giftName={p.giftName} onClose={p.onClose} />
  if (p.step === 'waiting' && p.topUp) {
    return <RecargaAguardandoStep topUp={p.topUp} coins={p.coins} onReopen={p.onReopen} />
  }
  if (p.step === 'method') {
    return <RecargaMetodoStep error={p.error} providers={p.view.providers} onChoose={p.onMethod} />
  }
  if (p.step === 'coin') {
    return (
      <RecargaMoedaStep
        coins={p.coins}
        amountCents={p.amountCents}
        busy={p.busy}
        error={p.error}
        onChoose={p.onCoin}
      />
    )
  }
  return (
    <RecargaValorStep
      view={p.view}
      method={p.method}
      busy={p.busy}
      error={p.error}
      onSubmit={p.onAmount}
    />
  )
}

interface PaidProps {
  topUp: TopUp
  giftName?: string | null
  onClose(): void
}

/** O texto do recebido: a cripto que chegou a menos diz quanto entrou. */
function paidText(topUp: TopUp, giftName?: string | null): string {
  if (creditedPartially(topUp)) return partialNotice(topUp)
  if (giftName) return giftSentText(giftName)
  return `Pagamento recebido. ${formatPontos(topUp.amount_cents)} entraram no seu saldo.`
}

function PaidStep({ topUp, giftName, onClose }: PaidProps): React.JSX.Element {
  return (
    <div className="flex flex-col gap-4">
      <p aria-live="polite" className="text-ds-md font-semibold text-strong">
        {paidText(topUp, giftName)}
      </p>
      <Button size="lg" className="w-full" onClick={onClose}>
        Fechar
      </Button>
    </div>
  )
}

/**
 * "Voltar": da espera, sempre (a recarga segue pendente na lista); com mais
 * de um meio, também do valor e da moeda.
 */
const canGoBack = (view: CreditsView, step: RecargaStep): boolean =>
  step === 'waiting' ||
  (methodOptions(view.providers).length > 1 && (step === 'amount' || step === 'coin'))

type RecargaState = ReturnType<typeof useCreditosStore.getState>

/** O miolo da janela: o passo e o "Voltar". */
export function RecargaBody({
  view,
  s
}: {
  view: CreditsView
  s: RecargaState
}): React.JSX.Element {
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
        onClose={s.hide}
      />
      {canGoBack(view, s.step) && (
        <Button variant="ghost" size="sm" className="self-start" onClick={s.back}>
          Voltar
        </Button>
      )}
    </div>
  )
}

/**
 * A janela "Comprar pontos" (só para mim), ligada ao store. Esc fecha e
 * o foco volta ao botão que abriu.
 */
function RecargaModal({ view }: { view: CreditsView }): React.JSX.Element {
  const s = useCreditosStore()
  useRecargaPolling(s.step)
  return (
    <Modal open title="Comprar pontos" onClose={s.hide}>
      <RecargaBody view={view} s={s} />
    </Modal>
  )
}

export default RecargaModal
