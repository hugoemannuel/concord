import Button from '../../../shared/ui/Button'
import Spinner from '../../../shared/ui/Spinner'
import type { Coin, TopUp } from '../api/creditos'
import RecargaCriptoStep from './RecargaCriptoStep'

interface Props {
  topUp: TopUp
  coins: Coin[] | null
  onReopen(): void
  onCancel(): void
}

/** Esperando o pagamento: muda sozinho para "recebido" (WS ou consulta a cada 5 s). */
function RecargaAguardandoStep({ topUp, coins, onReopen, onCancel }: Props): React.JSX.Element {
  if (topUp.pay)
    return <RecargaCriptoStep pay={topUp.pay} url={topUp.url} coins={coins} onReopen={onReopen} />
  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-start gap-3">
        <Spinner className="mt-0.5 shrink-0" />
        <p className="text-ds-sm text-normal">
          Abrimos a página de pagamento no seu navegador. Assim que o pagamento cair, seu saldo
          aparece aqui.
        </p>
      </div>
      <div className="flex flex-col gap-2 sm:flex-row-reverse">
        <Button size="lg" className="w-full sm:w-auto" onClick={onReopen}>
          Abrir de novo
        </Button>
        <Button variant="ghost" size="lg" className="w-full sm:w-auto" onClick={onCancel}>
          Cancelar
        </Button>
      </div>
    </div>
  )
}

export default RecargaAguardandoStep
