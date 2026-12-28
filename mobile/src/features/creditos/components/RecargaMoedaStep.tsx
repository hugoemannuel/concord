import { ActivityIndicator, Text, View } from 'react-native'
import { colors } from '../../../shared/theme/tokens'
import type { Coin } from '../api/creditos'
import { coinLabel, formatBRL } from '../lib/creditos'
import { pontosEPreco } from '../lib/pontos'
import { OptionCard } from './OptionCard'
import { passo, StepError } from './passos'

interface Props {
  /** null: ainda carregando. */
  coins: Coin[] | null
  amountCents: number
  busy: boolean
  error: string | null
  onChoose: (code: string) => void
}

/** Cripto: a moeda. Abaixo do mínimo dela, aparece desabilitada com o mínimo. */
export function RecargaMoedaStep({ coins, amountCents, busy, error, onChoose }: Props) {
  return (
    <View style={passo.step}>
      <Text style={passo.strong}>{pontosEPreco(amountCents)}</Text>
      {(coins ?? []).map((c) => {
        const below = amountCents < c.min_cents
        return <OptionCard key={c.code} label={coinLabel(c)} hints={below ? [`mínimo ${formatBRL(c.min_cents)}`] : []} disabled={below || busy} onPress={() => onChoose(c.code)} />
      })}
      {coins === null || busy ? <ActivityIndicator color={colors.textMuted} /> : null}
      <StepError text={error} />
    </View>
  )
}
