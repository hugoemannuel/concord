import { Ionicons } from '@expo/vector-icons'
import { StyleSheet, Text, View } from 'react-native'
import { useNow } from '../../../shared/hooks/useNow'
import { colors, fontSize, spacing } from '../../../shared/theme/tokens'
import type { Palpite } from '../api/palpites'
import { DEFAULT_EXCESS, myOutlook } from '../lib/excedente'
import { autoGameLabel, historyHint, isActive, isAutoMode, timeLeft } from '../lib/palpites'
import { announcement } from '../lib/resumo'
import { parte } from './partes'

const STATUS_ICON: Partial<Record<Palpite['status'], keyof typeof Ionicons.glyphMap>> = { locked: 'lock-closed', resolved: 'trophy', cancelled: 'close-circle' }

/** Linha do resultado automático e, ativo, a espera: ao vivo, até a partida começar; por histórico, até ela acabar, com as regras do modo. */
function AutoLine({ palpite }: { palpite: Palpite }) {
  if (!palpite.auto || !isAutoMode(palpite.mode)) return null
  const waiting = palpite.auto.state === 'waiting' && isActive(palpite)
  const rules = historyHint(palpite.mode)
  return (
    <View style={parte.tight}>
      <Text style={parte.muted}>
        Resultado automático pela conta {palpite.auto.riot_id} ({autoGameLabel(palpite.mode)})
      </Text>
      {waiting ? <Text style={parte.muted}>{rules ? 'Aguardando o fim da partida…' : 'Aguardando a partida começar…'}</Text> : null}
      {waiting && rules ? <Text style={parte.small}>{rules}</Text> : null}
    </View>
  )
}

/** A contagem até fechar: fica fora do aviso, para o leitor de tela não ler a cada segundo. */
function Countdown({ closesAt }: { closesAt: string }) {
  const now = useNow(1000)
  return (
    <View style={styles.line}>
      <Ionicons name="time-outline" size={16} color={colors.textMuted} />
      <Text style={parte.muted}>Palpites fecham em {timeLeft(closesAt, now)}</Text>
    </View>
  )
}

/** A pergunta e o estado: aberto, a contagem; travado, "aguardando o resultado"; depois, o resultado. */
export function PalpiteHeader({ palpite }: { palpite: Palpite }) {
  const { my, status } = palpite
  const text = announcement(palpite, my ? myOutlook(palpite, my.option, 0, my.excess ?? DEFAULT_EXCESS) : null)
  return (
    <View style={parte.stack}>
      <Text accessibilityRole="header" style={styles.question}>
        {palpite.question}
      </Text>
      {status === 'open' ? <Countdown closesAt={palpite.closes_at} /> : null}
      {text ? (
        <View accessibilityLiveRegion="polite" style={[parte.box, styles.line]}>
          <Ionicons name={STATUS_ICON[status] ?? 'information-circle'} size={16} color={status === 'resolved' ? colors.textPositive : colors.textMuted} />
          <Text style={[parte.text, styles.fill]}>{text}</Text>
        </View>
      ) : null}
      <AutoLine palpite={palpite} />
    </View>
  )
}

const styles = StyleSheet.create({
  question: { color: colors.textStrong, fontSize: fontSize.lg, fontWeight: '700' },
  line: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  fill: { flex: 1 }
})
