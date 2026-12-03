import { useSearchParams } from 'react-router-dom'
import AuthLayout from '../../auth/components/AuthLayout'

/**
 * Volta da página de pagamento (success_url e cancel_url do Stripe e da
 * NOWPayments). Pública, sem login e sem chamar o servidor: só diz o
 * resultado. Quem confirma o saldo é o servidor, nunca esta página.
 */
function CreditosRetorno(): React.JSX.Element {
  const [params] = useSearchParams()
  const canceled = params.get('cancelada') === '1'
  return (
    <AuthLayout>
      <h1 className="text-ds-xl font-semibold text-strong">
        {canceled
          ? 'Pagamento cancelado. Nada foi cobrado.'
          : 'Pagamento recebido. Pode voltar para a Salinha.'}
      </h1>
    </AuthLayout>
  )
}

export default CreditosRetorno
