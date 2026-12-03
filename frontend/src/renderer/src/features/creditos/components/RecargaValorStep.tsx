import { useState } from 'react'
import Button from '../../../shared/ui/Button'
import Input from '../../../shared/ui/Input'
import type { CreditsProvider, CreditsView } from '../api/creditos'
import { amountError, blockedMessage, formatBRL, parseAmount } from '../lib/creditos'

interface Props {
  view: CreditsView
  method: CreditsProvider
  busy: boolean
  error: string | null
  onSubmit(cents: number): void
  /** Só para teste: o "Outro" já digitado. */
  initialOther?: string
}

/** Valor do botão: inteiro sem centavos ("R$ 25"). */
const chipLabel = (cents: number): string => formatBRL(cents).replace(/,00$/, '')

const INTRO = 'Escolha quanto quer colocar.'
const STRIPE_INTRO = `${INTRO} Você paga por Pix ou cartão numa página segura do Stripe.`

/** Valores prontos e "Outro"; Enter continua (é um formulário). */
function RecargaValorStep({
  view,
  method,
  busy,
  error,
  onSubmit,
  initialOther
}: Props): React.JSX.Element {
  const [picked, setPicked] = useState<number | 'other'>(
    initialOther === undefined ? view.presets[0] : 'other'
  )
  const [other, setOther] = useState(initialOther ?? '')
  const cents = picked === 'other' ? parseAmount(other) : picked
  const invalid = amountError(cents, view.min_cents, view.max_cents)
  const blocked = view.can_top_up ? '' : blockedMessage(view.blocked)

  const submit = (e: React.FormEvent): void => {
    e.preventDefault()
    if (cents && !invalid && !blocked) onSubmit(cents)
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-4">
      <p className="text-ds-sm text-muted">{method === 'stripe' ? STRIPE_INTRO : INTRO}</p>
      <div role="group" aria-label="Valor" className="grid grid-cols-2 gap-2 md:grid-cols-5">
        {view.presets.map((v) => (
          <Chip key={v} pressed={picked === v} onClick={() => setPicked(v)}>
            {chipLabel(v)}
          </Chip>
        ))}
        <Chip pressed={picked === 'other'} onClick={() => setPicked('other')} wide>
          Outro
        </Chip>
      </div>
      {picked === 'other' && (
        <Input
          label="Valor"
          inputMode="decimal"
          autoFocus
          placeholder="R$ 30,00"
          value={other}
          onChange={(e) => setOther(e.target.value)}
          error={other.trim() ? invalid : null}
        />
      )}
      <Button
        type="submit"
        size="lg"
        className="w-full"
        loading={busy}
        disabled={Boolean(blocked) || Boolean(invalid)}
      >
        Continuar para o pagamento
      </Button>
      {blocked && <p className="text-center text-ds-sm text-muted">{blocked}</p>}
      {error && (
        <p role="alert" className="text-center text-ds-sm text-danger">
          {error}
        </p>
      )}
    </form>
  )
}

interface ChipProps {
  pressed: boolean
  onClick(): void
  /** "Outro" ocupa a linha inteira no celular. */
  wide?: boolean
  children: React.ReactNode
}

/** Botão de escolha (valor; "Para mim" / "Para um amigo"). */
export function Chip({ pressed, onClick, wide, children }: ChipProps): React.JSX.Element {
  return (
    <button
      type="button"
      aria-pressed={pressed}
      onClick={onClick}
      className={`focus-ring min-h-11 cursor-pointer rounded-lg border text-ds-sm font-semibold transition-colors ${
        wide ? 'col-span-2 md:col-span-1' : ''
      } ${pressed ? 'border-brand bg-brand/15 text-strong' : 'border-subtle bg-fg/5 text-normal hover:bg-fg/10'}`}
    >
      {children}
    </button>
  )
}

export default RecargaValorStep
