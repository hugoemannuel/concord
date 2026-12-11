import { useState } from 'react'
import Button from '../../../shared/ui/Button'
import Input from '../../../shared/ui/Input'
import type { CreditsView, PayMethod } from '../api/creditos'
import { amountError, blockedMessage, formatBRL, parseAmount } from '../lib/creditos'
import { formatPontos, pontosEPreco } from '../lib/pontos'

interface Props {
  view: CreditsView
  method: PayMethod
  busy: boolean
  error: string | null
  onSubmit(cents: number): void
  /** Só para teste: o "Outro" já digitado. */
  initialOther?: string
}

const INTRO = 'Escolha quantos pontos quer comprar.'
const CARD_INTRO = `${INTRO} Você paga com cartão numa página segura do Stripe.`

/**
 * Pacotes prontos (os pontos e o preço), "Outro" (pontos inteiros) e o
 * resumo do escolhido; Enter continua (é um formulário).
 */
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
      <p className="text-ds-sm text-muted">{method === 'card' ? CARD_INTRO : INTRO}</p>
      <div role="group" aria-label="Valor" className="grid grid-cols-2 gap-2 md:grid-cols-5">
        {view.presets.map((v) => (
          <Chip key={v} pressed={picked === v} onClick={() => setPicked(v)}>
            <span className="block tabular-nums">{formatPontos(v)}</span>
            <span className="block text-ds-xs font-normal tabular-nums text-muted">
              {formatBRL(v)}
            </span>
          </Chip>
        ))}
        <Chip pressed={picked === 'other'} onClick={() => setPicked('other')} wide>
          Outro
        </Chip>
      </div>
      {picked === 'other' && (
        <Input
          label="Pontos"
          inputMode="numeric"
          autoFocus
          placeholder="30"
          value={other}
          onChange={(e) => setOther(e.target.value)}
          error={other.trim() ? invalid : null}
        />
      )}
      {cents !== null && !invalid && (
        <p className="text-ds-sm font-medium tabular-nums text-strong">{pontosEPreco(cents)}</p>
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

/** Botão de escolha (o valor). */
export function Chip({ pressed, onClick, wide, children }: ChipProps): React.JSX.Element {
  return (
    <button
      type="button"
      aria-pressed={pressed}
      onClick={onClick}
      className={`focus-ring min-h-11 cursor-pointer py-1.5 rounded-lg border text-ds-sm font-semibold transition-colors ${
        wide ? 'col-span-2 md:col-span-1' : ''
      } ${pressed ? 'border-brand bg-brand/15 text-strong' : 'border-subtle bg-fg/5 text-normal hover:bg-fg/10'}`}
    >
      {children}
    </button>
  )
}

export default RecargaValorStep
