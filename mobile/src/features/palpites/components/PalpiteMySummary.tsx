import { Text, View } from 'react-native'
import type { Palpite } from '../api/palpites'
import { DEFAULT_EXCESS, myOutlook } from '../lib/excedente'
import { isActive } from '../lib/palpites'
import { OTHER_EMPTY, returnedText, summaryLines } from '../lib/resumo'
import { parte, PartTitle } from './partes'

/** "Seu palpite": quanto a pessoa pôs e, sem resultado ainda, o que ela ganha ou perde de verdade; depois da trava, o que voltou. */
export function PalpiteMySummary({ palpite }: { palpite: Palpite }) {
  const my = palpite.my
  if (!my) return null
  const outlook = myOutlook(palpite, my.option, 0, my.excess ?? DEFAULT_EXCESS)
  const lines = summaryLines(palpite, my.option, outlook)
  const back = palpite.status === 'open' ? null : returnedText(outlook)
  const chances = outlook.otherEmpty ? [OTHER_EMPTY] : [lines.win, lines.lose]
  return (
    <View style={parte.box}>
      <PartTitle text="Seu palpite" />
      <Text style={parte.strong}>{lines.put}</Text>
      {(isActive(palpite) ? chances : []).map((t) => (
        <Text key={t} style={parte.text}>
          {t}
        </Text>
      ))}
      {back ? <Text style={parte.text}>{back}</Text> : null}
    </View>
  )
}
