import type { CreditsView, PayMethod } from '../api/creditos'
import { METHOD_LABEL, methodOptions } from '../lib/metodos'

const ALL: CreditsView['providers'] = { stripe: true, crypto: true }

/** Colunas da escolha a partir do celular deitado (literais, para o Tailwind achar). */
const COLS: Record<number, string> = { 2: 'sm:grid-cols-2', 3: 'sm:grid-cols-3' }

/**
 * A escolha do pagamento: Pix, Cartão e Cripto, só os dos provedores
 * ligados. A recarga que expira volta para cá, então o aviso aparece aqui
 * também (no presente comprado, mesmo com um meio só).
 */
function RecargaMetodoStep({
  error,
  providers = ALL,
  onChoose
}: {
  error?: string | null
  providers?: CreditsView['providers']
  onChoose(method: PayMethod): void
}): React.JSX.Element {
  const options = methodOptions(providers)
  return (
    <div className="flex flex-col gap-3">
      <div className={`grid grid-cols-1 gap-2 ${COLS[options.length] ?? ''}`}>
        {options.map((m) => (
          <button
            key={m}
            type="button"
            onClick={() => onChoose(m)}
            className="focus-ring min-h-14 cursor-pointer rounded-lg border border-subtle bg-fg/5 px-4 text-ds-md font-semibold text-strong transition-colors hover:bg-fg/10"
          >
            {METHOD_LABEL[m]}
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
