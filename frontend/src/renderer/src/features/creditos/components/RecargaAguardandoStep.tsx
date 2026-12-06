import Button from '../../../shared/ui/Button'
import Spinner from '../../../shared/ui/Spinner'
import type { Coin, TopUp } from '../api/creditos'
import RecargaCriptoStep from './RecargaCriptoStep'
import RecargaPixStep from './RecargaPixStep'

interface Props {
  topUp: TopUp
  coins: Coin[] | null
  onReopen(): void
}

/**
 * Esperando o pagamento: Pix dentro do app, cripto ou a página do Stripe
 * (cartão). Muda sozinho para "recebido" (WS ou consulta a cada 5 s). O
 * "Voltar" (a recarga segue pendente) fica com a janela.
 */
function RecargaAguardandoStep({ topUp, coins, onReopen }: Props): React.JSX.Element {
  if (topUp.pix) return <RecargaPixStep topUp={topUp} onReopen={onReopen} />
  if (topUp.pay)
    return (
      <RecargaCriptoStep
        pay={topUp.pay}
        amountCents={topUp.amount_cents}
        url={topUp.url}
        coins={coins}
        onReopen={onReopen}
      />
    )
  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-start gap-3">
        <Spinner className="mt-0.5 shrink-0" />
        <p className="text-ds-sm text-normal">
          Abrimos a página de pagamento no seu navegador. Assim que o pagamento cair, seu saldo
          aparece aqui.
        </p>
      </div>
      <Button size="lg" className="w-full sm:w-auto sm:self-end" onClick={onReopen}>
        Abrir de novo
      </Button>
    </div>
  )
}

export default RecargaAguardandoStep
