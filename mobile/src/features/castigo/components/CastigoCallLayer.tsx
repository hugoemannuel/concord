import { Ionicons } from '@expo/vector-icons'
import { StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, radius, spacing } from '../../../shared/theme/tokens'
import { useCastigoLive } from '../hooks/useCastigoLive'
import { useMyCastigo } from '../hooks/useMyCastigo'
import { CASTIGO_COPY, clockTime, effectsSummary } from '../lib/castigoCopy'
import { CastigoVoteCard } from './CastigoVoteCard'

function SelfNotice({ serverId }: { serverId: string }) {
  const mine = useMyCastigo(serverId)
  if (!mine) return null
  return (
    <View accessibilityRole="alert" style={styles.card}>
      <View style={styles.head}>
        <Ionicons name="time-outline" size={18} color={colors.textDanger} />
        <View style={styles.texts}>
          <Text style={styles.title}>{CASTIGO_COPY.selfTitle}</Text>
          <Text style={styles.sub}>
            {effectsSummary(mine.effects)} · {CASTIGO_COPY.endsAt(clockTime(mine.endsAt))}
          </Text>
        </View>
      </View>
    </View>
  )
}

/** O castigo na tela da call de um servidor: carrega e acompanha, mostra a votação aberta e o meu castigo. */
export function CastigoCallLayer({ serverId, callId }: { serverId: string; callId: string | null }) {
  useCastigoLive(serverId, callId)
  return (
    <>
      <SelfNotice serverId={serverId} />
      {callId ? <CastigoVoteCard serverId={serverId} callId={callId} /> : null}
    </>
  )
}

const styles = StyleSheet.create({
  card: { marginHorizontal: spacing.md, marginBottom: spacing.sm, padding: spacing.md, borderRadius: radius.lg, borderWidth: 1, borderColor: 'rgba(255,160,155,0.35)', backgroundColor: colors.bgFloating },
  head: { flexDirection: 'row', gap: spacing.sm },
  texts: { flex: 1, gap: 2 },
  title: { color: colors.textStrong, fontSize: fontSize.sm, fontWeight: '700' },
  sub: { color: colors.textMuted, fontSize: fontSize.xs }
})
