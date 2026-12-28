import { useState } from 'react'
import { Text, View } from 'react-native'
import { Button } from '../../../shared/ui/Button'
import { Input } from '../../../shared/ui/Input'
import type { Palpite, PalpiteOption, PointsView } from '../api/palpites'
import { DEFAULT_EXCESS, myOutlook } from '../lib/excedente'
import { hasStakePoints, NO_POINTS, parseStake, stakeError } from '../lib/palpites'
import { OTHER_EMPTY, previewText } from '../lib/resumo'
import { balanceOf } from '../lib/saldo'
import { usePalpitesStore } from '../store/palpitesStore'
import { parte, Pill } from './partes'

const QUICK_STAKES = [5, 10, 25, 50]

/** A linha embaixo dos valores: o que falta escolher ou a prévia (quanto a mais e o ganho líquido). */
function hintText(palpite: Palpite, option: PalpiteOption | null, amount: number | null): string {
  if (!option) return 'Escolha uma opção.'
  if (amount === null) return 'Escolha quanto palpitar.'
  const outlook = myOutlook(palpite, option, amount, palpite.my?.excess ?? DEFAULT_EXCESS)
  return outlook.otherEmpty ? OTHER_EMPTY : previewText(palpite, option, amount, outlook.gain)
}

interface Props {
  palpite: Palpite
  option: PalpiteOption | null
  points: PointsView
  busy: boolean
}

/** Valores rápidos, o campo livre, a prévia e o "Palpitar". O mínimo e o saldo vêm do servidor; não há máximo. */
export function PalpiteStakeBar({ palpite, option, points, busy }: Props) {
  const [raw, setRaw] = useState('')
  const amount = parseStake(raw)
  const error = stakeError(amount, { min: points.min_stake, balanceCents: balanceOf(points) })
  // Sem o mínimo de pontos: tudo travado, com uma linha só (sem dizer como ganhar).
  const empty = !hasStakePoints(points)
  const stake = (): void => {
    if (option && amount !== null) void usePalpitesStore.getState().stake(palpite.id, option, amount)
  }
  return (
    <View style={parte.stack}>
      <View accessibilityLabel="Valor" style={parte.row}>
        {QUICK_STAKES.map((v) => (
          <Pill key={v} label={String(v)} selected={amount === v} disabled={empty} onPress={() => setRaw(String(v))} />
        ))}
      </View>
      <Input label="Outro valor" keyboardType="number-pad" editable={!empty} value={raw} onChangeText={setRaw} error={raw ? error : null} />
      {empty || !raw || !error ? <Text style={parte.muted}>{empty ? NO_POINTS : hintText(palpite, option, amount)}</Text> : null}
      <Button title="Palpitar" loading={busy} disabled={empty || !option || Boolean(error)} onPress={stake} />
    </View>
  )
}
