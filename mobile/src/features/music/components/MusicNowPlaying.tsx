import { useEffect, useState } from 'react'
import { Pressable, StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, MIN_TOUCH, radius, spacing, veil } from '../../../shared/theme/tokens'
import { skipMusic, type MusicItem, type MusicState } from '../api/music'
import { formatDuration, T17, T21 } from '../lib/music'
import { musicFailed } from '../lib/musicFailed'
import { useMusicStore } from '../store/musicStore'
import { useYouTubeMusicStore } from '../store/youtubeMusicStore'
import { MusicVideo } from './MusicVideo'

/** Segundos desde o início da faixa (relógio local), atualizados a cada segundo. */
function useElapsedMs(startedAt: number | null): number {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    if (startedAt === null) return
    const timer = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(timer)
  }, [startedAt])
  return startedAt === null ? 0 : Math.max(0, now - startedAt)
}

/** Volta a ouvir a música do YouTube que parei só para mim. */
function ResumeButton({ item }: { item: MusicItem }) {
  const stopped = useYouTubeMusicStore((s) => s.stoppedId === item.id)
  const resume = useYouTubeMusicStore((s) => s.resume)
  if (!item.embed || !stopped) return null
  return (
    <Pressable accessibilityRole="button" onPress={resume} style={styles.button}>
      <Text style={styles.buttonText}>{T21.resume}</Text>
    </Pressable>
  )
}

/** "Tocando agora": capa ou vídeo, título, progresso e o pular ou votar. */
export function MusicNowPlaying({ state, serverId, meId }: { state: MusicState; serverId: string; meId?: string }) {
  const serverOffsetMs = useMusicStore((s) => s.serverOffsetMs)
  const now = state.now!
  const elapsed = useElapsedMs(now.started_at - serverOffsetMs)
  const mine = now.item.requested_by.id === meId
  const voted = !!meId && state.skip.voters.includes(meId)
  const pct = Math.min(100, (elapsed / Math.max(1, now.item.duration_ms)) * 100)
  return (
    <View style={styles.now}>
      <MusicVideo serverId={serverId} item={now.item} startedAt={now.started_at} />
      <Text accessibilityRole="header" style={styles.nowTitle} numberOfLines={2}>
        {now.item.title}
      </Text>
      <Text style={styles.meta} numberOfLines={1}>
        {now.item.artist} · @{now.item.requested_by.username}
      </Text>
      <View style={styles.bar}>
        <View style={[styles.barFill, { width: `${pct}%` }]} />
      </View>
      <View style={styles.times}>
        <Text style={styles.time}>{formatDuration(elapsed)}</Text>
        <Text style={styles.time}>{formatDuration(now.item.duration_ms)}</Text>
      </View>
      <ResumeButton item={now.item} />
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ disabled: !mine && voted }}
        disabled={!mine && voted}
        onPress={() => void skipMusic(serverId).catch(musicFailed)}
        style={[styles.button, !mine && voted && styles.buttonOff]}
      >
        <Text style={styles.buttonText}>{mine ? T17.skip : T17.vote(state.skip.votes, state.skip.needed)}</Text>
      </Pressable>
    </View>
  )
}

const styles = StyleSheet.create({
  now: { gap: spacing.sm },
  nowTitle: { color: colors.textStrong, fontSize: fontSize.md, fontWeight: '600' },
  meta: { color: colors.textMuted, fontSize: fontSize.xs },
  bar: { height: 4, borderRadius: 2, overflow: 'hidden', backgroundColor: veil(0.1) },
  barFill: { height: '100%', backgroundColor: '#a78bfa' },
  times: { flexDirection: 'row', justifyContent: 'space-between' },
  time: { color: colors.textFaint, fontSize: 10 },
  button: { minHeight: MIN_TOUCH, alignItems: 'center', justifyContent: 'center', borderRadius: radius.md, backgroundColor: veil(0.1), paddingHorizontal: spacing.md },
  buttonOff: { opacity: 0.5 },
  buttonText: { color: colors.textStrong, fontSize: fontSize.sm, fontWeight: '600' }
})
