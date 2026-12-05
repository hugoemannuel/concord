import type { CreditsProvider, CreditsView } from '../api/creditos'

const OPTIONS: { id: CreditsProvider; label: string; on: keyof CreditsView['providers'] }[] = [
  { id: 'stripe', label: 'Pix ou cartão', on: 'stripe' },
  { id: 'nowpayments', label: 'Cripto', on: 'crypto' }
]

const ALL: CreditsView['providers'] = { stripe: true, crypto: true }

/**
 * A escolha do pagamento: Pix ou cartão × Cripto, só os provedores ligados.
 * A recarga que expira volta para cá, então o aviso aparece aqui também (no
 * presente comprado, mesmo com um provedor só).
 */
function RecargaMetodoStep({
  error,
  providers = ALL,
  onChoose
}: {
  error?: string | null
  providers?: CreditsView['providers']
  onChoose(method: CreditsProvider): void
}): React.JSX.Element {
  const options = OPTIONS.filter((o) => providers[o.on])
  return (
    <div className="flex flex-col gap-3">
      <div className={`grid grid-cols-1 gap-2 ${options.length > 1 ? 'sm:grid-cols-2' : ''}`}>
        {options.map((o) => (
          <button
            key={o.id}
            type="button"
            onClick={() => onChoose(o.id)}
            className="focus-ring min-h-14 cursor-pointer rounded-lg border border-subtle bg-fg/5 px-4 text-ds-md font-semibold text-strong transition-colors hover:bg-fg/10"
          >
            {o.label}
          </button>
        ))}
      </div>
      {error && (
        <p role="alert" className="text-center text-ds-sm text-danger">
          {error}
        </p>
      )}
    </div>
  )
}

export default RecargaMetodoStep
