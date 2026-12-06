import { useEffect, useState } from 'react'
import { StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, spacing } from '../../../shared/theme/tokens'
import { useAuthStore } from '../../auth/store/authStore'
import { formatDuration, qualityLabel } from '../lib/connectionQuality'
import { useCallClockStore } from '../store/callClockStore'
import { useConnectionQualityStore } from '../store/connectionQualityStore'
import { QualityBars } from './QualityBars'

/** Segundos desde `startedAt`, atualizando a cada segundo (null = parado). */
function useElapsed(startedAt: number | null): number {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    if (startedAt === null) return
    setNow(Date.now())
    const id = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(id)
  }, [startedAt])
  return startedAt === null ? 0 : Math.max(0, Math.floor((now - startedAt) / 1000))
}

/** Tempo na chamada e as barrinhas da minha conexão, ao lado do status no topo da tela. */
export function CallClock() {
  const startedAt = useCallClockStore((s) => s.startedAt)
  const meId = useAuthStore((s) => s.user?.id)
  const quality = useConnectionQualityStore((s) => (meId ? s.byUser[meId] : undefined))
  const elapsed = useElapsed(startedAt)
  if (startedAt === null) return null
  const known = quality && quality !== 'unknown'
  return (
    <View style={styles.row}>
      <Text accessibilityLabel={`Tempo de chamada ${formatDuration(elapsed)}`} style={styles.time}>
        {formatDuration(elapsed)}
      </Text>
      {known ? (
        <View accessible accessibilityRole="image" accessibilityLabel={qualityLabel(quality, null)}>
          <QualityBars quality={quality} />
        </View>
      ) : null}
    </View>
  )
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  time: { color: colors.textPositive, fontSize: fontSize.sm, fontWeight: '600', fontVariant: ['tabular-nums'] }
})
