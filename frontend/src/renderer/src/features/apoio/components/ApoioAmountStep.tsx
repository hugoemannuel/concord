import { useState } from 'react'
import Button from '../../../shared/ui/Button'
import Input from '../../../shared/ui/Input'
import BadgeIcon from '../../levels/components/BadgeIcon'
import type { ApoioView } from '../api/apoio'
import { AMOUNTS_CENTS, blockedLabel, formatBRL, parseAmount } from '../lib/apoio'
import ApoioRanking from './ApoioRanking'

export const APOIO_TITLE_ID = 'apoio-titulo'

interface Props {
  view: ApoioView
  busy: boolean
  error: string | null
  onDonate(amountCents: number): void
}

/** Valor do botão: inteiro sem centavos ("R$ 25"). */
const chipLabel = (cents: number): string => formatBRL(cents).replace(',00', '')

/** Primeiro passo: por que apoiar, o valor, o botão e o ranking. */
function ApoioAmountStep({ view, busy, error, onDonate }: Props): React.JSX.Element {
  const [picked, setPicked] = useState<number | 'other'>(2500)
  const [other, setOther] = useState('')
  const cents = picked === 'other' ? parseAmount(other) : picked
  const blocked = view.can_donate ? null : (blockedLabel(view.blocked) ?? 'A campanha não está aberta.')
  const submit = (e: React.FormEvent): void => {
    e.preventDefault()
    if (cents && !blocked) onDonate(cents)
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-4">
      <header className="flex flex-col items-center gap-2 pt-2 text-center">
        <BadgeIcon category="coracao" tier={1} size={72} rarity="mitico" />
        <h2 id={APOIO_TITLE_ID} className="text-ds-xl font-bold text-strong">
          Ajude a Salinha a se tornar real
        </h2>
        <p className="text-ds-sm text-muted">
          A Salinha é feita por pouca gente, no tempo livre. Seu apoio vai para quem faz a Salinha: manter tudo no ar e
          ter tempo para criar o que vem por aí.
        </p>
      </header>
      {view.open && (
        <>
          <div role="group" aria-label="Valor do apoio" className="grid grid-cols-3 gap-2 sm:grid-cols-5">
            {AMOUNTS_CENTS.map((v) => (
              <Chip key={v} pressed={picked === v} onClick={() => setPicked(v)}>
                {chipLabel(v)}
              </Chip>
            ))}
            <Chip pressed={picked === 'other'} onClick={() => setPicked('other')}>
              Outro
            </Chip>
          </div>
          {picked === 'other' && (
            <Input
              label="Valor (de R$ 2 a R$ 1.000)"
              inputMode="decimal"
              autoFocus
              placeholder="R$ 30,00"
              value={other}
              onChange={(e) => setOther(e.target.value)}
              error={other && cents === null ? 'Escolha um valor entre R$ 2 e R$ 1.000.' : null}
            />
          )}
          <Button type="submit" size="lg" className="w-full" loading={busy} disabled={Boolean(blocked) || !cents}>
            {blocked ?? 'Apoiar com Pix'}
          </Button>
          {error && (
            <p role="alert" className="text-center text-ds-sm text-danger">
              {error}
            </p>
          )}
          <p className="text-center text-ds-xs text-muted">Valores nunca aparecem para ninguém. Só você vê quanto já apoiou.</p>
        </>
      )}
      <ApoioRanking view={view} />
    </form>
  )
}

function Chip({ pressed, onClick, children }: { pressed: boolean; onClick(): void; children: React.ReactNode }): React.JSX.Element {
  return (
    <button
      type="button"
      aria-pressed={pressed}
      onClick={onClick}
      className={`focus-ring min-h-11 rounded-lg border text-ds-sm font-semibold transition-colors ${
        pressed ? 'border-warning bg-warning/15 text-strong' : 'border-subtle bg-fg/5 text-normal hover:bg-fg/10'
      }`}
    >
      {children}
    </button>
  )
}

export default ApoioAmountStep
