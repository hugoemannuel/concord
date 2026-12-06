import { useState } from 'react'
import Button from '../../../shared/ui/Button'
import Input from '../../../shared/ui/Input'
import type { Palpite, PalpiteExcess, PalpiteOption, PointsView } from '../api/palpites'
import { myOutlook } from '../lib/excedente'
import { hasStakePoints, NO_POINTS, parseStake, stakeError } from '../lib/palpites'
import { OTHER_EMPTY, previewText } from '../lib/resumo'
import { balanceOf } from '../lib/saldo'

const QUICK_STAKES = [5, 10, 25, 50]

interface Props {
  palpite: Palpite
  option: PalpiteOption | null
  points: PointsView
  /** A escolha do excesso que vai com o palpite (a da pessoa, ou retirar). */
  excess: PalpiteExcess
  busy: boolean
  onStake: (points: number) => void
}

/**
 * Valores rápidos (uma linha que rola no celular), o campo livre, a prévia
 * (quanto a mais e o ganho líquido) e o "Palpitar". O mínimo e o saldo vêm
 * do servidor; não há máximo por palpite.
 */
function PalpiteStakeBar({
  palpite,
  option,
  points,
  excess,
  busy,
  onStake
}: Props): React.JSX.Element {
  const [raw, setRaw] = useState('')
  const amount = parseStake(raw)
  // Sem máximo por palpite: só o mínimo e o saldo (o max_stake do servidor é compatibilidade).
  const error = stakeError(amount, { min: points.min_stake, balanceCents: balanceOf(points) })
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
        <StakeHint
          palpite={palpite}
          option={option}
          amount={amount}
          excess={excess}
          error={raw ? error : null}
        />
      )}
      <Button loading={busy} disabled={!canSend} onClick={() => amount !== null && onStake(amount)}>
        Palpitar
      </Button>
    </div>
  )
}

/** A linha embaixo dos valores: o erro, o que falta escolher ou a prévia. */
export function StakeHint({
  palpite,
  option,
  amount,
  excess,
  error
}: {
  palpite: Palpite
  option: PalpiteOption | null
  amount: number | null
  excess: PalpiteExcess
  error: string | null
}): React.JSX.Element {
  if (error) return <p className="text-ds-xs text-danger">{error}</p>
  if (!option) return <p className="text-ds-xs text-muted">Escolha uma opção.</p>
  if (amount === null) return <p className="text-ds-xs text-muted">Escolha quanto palpitar.</p>
  const outlook = myOutlook(palpite, option, amount, excess)
  if (outlook.otherEmpty) return <p className="text-ds-xs text-muted">{OTHER_EMPTY}</p>
  return (
    <p className="text-ds-xs tabular-nums text-secondary">
      {previewText(palpite, option, amount, outlook.gain)}
    </p>
  )
}

export default PalpiteStakeBar
