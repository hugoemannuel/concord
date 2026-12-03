import Button from '../../../shared/ui/Button'
import Modal from '../../../shared/ui/Modal'
import type { Coin, CreditsProvider, CreditsView, TopUp } from '../api/creditos'
import { useRecargaPolling } from '../hooks/useRecargaPolling'
import { formatBRL } from '../lib/creditos'
import { giftSentText, recargaTitle } from '../lib/transferir'
import { useCreditosStore, type RecargaStep } from '../store/creditosStore'
import RecargaAguardandoStep from './RecargaAguardandoStep'
import RecargaDestino from './RecargaDestino'
import RecargaMetodoStep from './RecargaMetodoStep'
import RecargaMoedaStep from './RecargaMoedaStep'
import RecargaValorStep from './RecargaValorStep'

export interface RecargaStepProps {
  view: CreditsView
  step: RecargaStep
  method: CreditsProvider
  amountCents: number
  coins: Coin[] | null
  topUp: TopUp | null
  busy: boolean
  error: string | null
  /** Presente: o nome de quem ganhou (o "Recebido" diz para quem foi). */
  giftName?: string | null
  onMethod(method: CreditsProvider): void
  onAmount(cents: number): void
  onCoin(code: string): void
  onReopen(): void
  onClose(): void
}

/** O passo atual: método → valor → moeda (cripto) → aguardando → recebido. */
export function RecargaStepContent(p: RecargaStepProps): React.JSX.Element {
  if (p.step === 'paid' && p.topUp)
    return <PaidStep cents={p.topUp.amount_cents} giftName={p.giftName} onClose={p.onClose} />
  if (p.step === 'waiting' && p.topUp) {
    return (
      <RecargaAguardandoStep
        topUp={p.topUp}
        coins={p.coins}
        onReopen={p.onReopen}
        onCancel={p.onClose}
      />
    )
  }
  if (p.step === 'method') return <RecargaMetodoStep error={p.error} onChoose={p.onMethod} />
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
  cents: number
  giftName?: string | null
  onClose(): void
}

function PaidStep({ cents, giftName, onClose }: PaidProps): React.JSX.Element {
  return (
    <div className="flex flex-col gap-4">
      <p aria-live="polite" className="text-ds-md font-semibold text-strong">
        {giftName
          ? giftSentText(giftName)
          : `Pagamento recebido. ${formatBRL(cents)} entraram no seu saldo.`}
      </p>
      <Button size="lg" className="w-full" onClick={onClose}>
        Fechar
      </Button>
    </div>
  )
}

/** Para quem é a recarga: só se escolhe antes de criar a cobrança. */
const choosingRecipient = (step: RecargaStep): boolean => step === 'method' || step === 'amount'

/** Com mais de um provedor, os passos depois do método ganham o "Voltar". */
const canGoBack = (view: CreditsView, step: RecargaStep): boolean =>
  view.providers.stripe && view.providers.crypto && (step === 'amount' || step === 'coin')

type RecargaState = ReturnType<typeof useCreditosStore.getState>

/** O miolo da janela: para quem (antes do pagamento), o passo e o "Voltar". */
export function RecargaBody({
  view,
  s
}: {
  view: CreditsView
  s: RecargaState
}): React.JSX.Element {
  return (
    <div className="flex flex-col gap-4">
      {choosingRecipient(s.step) && (
        <RecargaDestino
          gift={s.gift}
          giftTo={s.giftTo}
          onChoose={s.chooseGift}
          onPick={s.pickGift}
        />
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

/** A janela de recarga, ligada ao store. Esc fecha e o foco volta ao botão que abriu. */
function RecargaModal({ view }: { view: CreditsView }): React.JSX.Element {
  const s = useCreditosStore()
  useRecargaPolling(s.step)
  return (
    <Modal open title={recargaTitle(s.gift)} onClose={s.hide}>
      <RecargaBody view={view} s={s} />
    </Modal>
  )
}

export default RecargaModal
