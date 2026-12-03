import { useState } from 'react'
import Button from '../../../shared/ui/Button'
import Input from '../../../shared/ui/Input'
import type { Palpite, PalpiteOption, PointsView } from '../api/palpites'
import {
  formatPoints,
  hasStakePoints,
  NO_POINTS,
  optionLabel,
  parseStake,
  previewPayout,
  stakeError
} from '../lib/palpites'

export const QUICK_STAKES = [50, 100, 250]

interface Props {
  palpite: Palpite
  option: PalpiteOption | null
  points: PointsView
  busy: boolean
  onStake: (points: number) => void
}

/**
 * Valores rápidos (uma linha que rola no celular), o campo livre, a prévia do
 * prêmio e o "Palpitar". Os limites e o saldo vêm do servidor.
 */
function PalpiteStakeBar({ palpite, option, points, busy, onStake }: Props): React.JSX.Element {
  const [raw, setRaw] = useState('')
  const amount = parseStake(raw)
  const error = stakeError(amount, {
    min: points.min_stake,
    max: points.max_stake,
    balance: points.points,
    already: palpite.my?.points ?? 0
  })
  // Sem o mínimo de pontos: tudo travado, com uma linha só (sem dizer como ganhar).
  const empty = !hasStakePoints(points)
  const canSend = !empty && Boolean(option) && !error && amount !== null

  return (
    <div className="flex flex-col gap-2">
      <div className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1" role="group" aria-label="Valor">
        {QUICK_STAKES.map((v) => (
          <Button
            key={v}
            size="sm"
            variant={amount === v ? 'primary' : 'secondary'}
            aria-pressed={amount === v}
            disabled={empty}
            className="shrink-0 tabular-nums"
            onClick={() => setRaw(String(v))}
          >
            {v}
          </Button>
        ))}
        <Input
          aria-label="Outro valor"
          placeholder="Outro valor"
          inputMode="numeric"
          disabled={empty}
          value={raw}
          onChange={(e) => setRaw(e.target.value)}
          className="min-w-24"
        />
      </div>
      {empty ? (
        <p className="text-ds-xs text-muted">{NO_POINTS}</p>
      ) : (
        <StakeHint palpite={palpite} option={option} amount={amount} error={raw ? error : null} />
      )}
      <Button loading={busy} disabled={!canSend} onClick={() => amount !== null && onStake(amount)}>
        Palpitar
      </Button>
    </div>
  )
}

function StakeHint({
  palpite,
  option,
  amount,
  error
}: {
  palpite: Palpite
  option: PalpiteOption | null
  amount: number | null
  error: string | null
}): React.JSX.Element {
  if (error) return <p className="text-ds-xs text-danger">{error}</p>
  if (!option) return <p className="text-ds-xs text-muted">Escolha uma opção.</p>
  if (amount === null) return <p className="text-ds-xs text-muted">Escolha quanto palpitar.</p>
  const payout = previewPayout(palpite, option, amount)
  return (
    <p className="text-ds-xs text-secondary">
      Se der {optionLabel(palpite, option)}, você recebe {formatPoints(payout)} pontos.
    </p>
  )
}

export default PalpiteStakeBar
