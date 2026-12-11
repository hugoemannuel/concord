import { useState } from 'react'
import Button from '../../../shared/ui/Button'
import Input from '../../../shared/ui/Input'
import { HeartIcon } from '../../../shared/ui/icons'
import { CoracaoHero } from './CoracaoPodium'
import type { ApoioView } from '../api/apoio'
import { AMOUNTS_CENTS, blockedLabel, daysLeft, formatBRL, parseAmount } from '../lib/apoio'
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
    <form onSubmit={submit} className="flex flex-col">
      <CoracaoHero label="Top 10 ganha · edição única" corner={view.open && view.ends_at && <ClosesIn endsAt={view.ends_at} />} />
      <div className="flex flex-col gap-4 px-6 pb-6 pt-5">
      <header className="flex flex-col gap-1.5">
        <h2 id={APOIO_TITLE_ID} className="text-ds-xl font-bold text-strong">
          Ajude a Salinha a se tornar real
        </h2>
        <p className="text-ds-sm text-secondary">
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
          <Button type="submit" size="lg" variant="support" icon={HeartIcon} className="w-full" loading={busy} disabled={Boolean(blocked) || !cents}>
            {blocked ?? 'Apoiar com Pix'}
          </Button>
          {error && (
            <p role="alert" className="text-center text-ds-sm text-danger">
              {error}
            </p>
          )}
          <p className="text-center text-ds-xs text-muted">Ninguém vê quanto você deu, só a posição</p>
        </>
      )}
      <ApoioRanking view={view} />
      </div>
    </form>
  )
}

/** "Fecha em N dias", no canto da faixa do topo. */
function ClosesIn({ endsAt }: { endsAt: string }): React.JSX.Element {
  const days = daysLeft(endsAt, new Date())
  return (
    <span className="rounded-full bg-warning/15 px-2 py-0.5 text-ds-xs font-semibold text-warning">
      {days <= 1 ? 'Fecha hoje' : `Fecha em ${days} dias`}
    </span>
  )
}

function Chip({ pressed, onClick, children }: { pressed: boolean; onClick(): void; children: React.ReactNode }): React.JSX.Element {
  return (
    <button
      type="button"
      aria-pressed={pressed}
      onClick={onClick}
      className={`focus-ring min-h-11 rounded-lg border text-ds-sm font-bold transition-colors ${
        pressed ? 'border-warning bg-warning/15 text-warning' : 'border-subtle bg-surface text-normal hover:bg-fg/10'
      }`}
    >
      {children}
    </button>
  )
}

export default ApoioAmountStep
