import type { CreditsProvider } from '../api/creditos'

const OPTIONS: { id: CreditsProvider; label: string }[] = [
  { id: 'stripe', label: 'Pix ou cartão' },
  { id: 'nowpayments', label: 'Cripto' }
]

/**
 * Primeiro passo, com os dois provedores ligados: Pix ou cartão × Cripto.
 * A recarga que expira volta para cá, então o aviso aparece aqui também.
 */
function RecargaMetodoStep({
  error,
  onChoose
}: {
  error?: string | null
  onChoose(method: CreditsProvider): void
}): React.JSX.Element {
  return (
    <div className="flex flex-col gap-3">
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        {OPTIONS.map((o) => (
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
