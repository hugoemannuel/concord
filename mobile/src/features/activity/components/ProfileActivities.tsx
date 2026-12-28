import { Ionicons } from '@expo/vector-icons'
import { useState } from 'react'
import { StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, radius, spacing } from '../../../shared/theme/tokens'
import { TextLink } from '../../../shared/ui/TextLink'
import { useNow } from '../../disappearing/hooks/useNow'
import { useActivities } from '../hooks/useActivities'
import { activityElapsed, type GameActivity, type ListeningActivity } from '../lib/friendActivity'
import { trackProgress } from '../lib/listeningProgress'
import { ListenAlsoSheet } from './ListenAlsoSheet'
import { useActivityStore } from '../store/activityStore'

function Box({ title, children }: { title: string; children?: React.ReactNode }) {
  return (
    <View style={styles.box}>
      <Text style={styles.header}>{title}</Text>
      {children}
    </View>
  )
}

/** "Jogando agora" ou "Usando agora": o jogo/app e há quanto tempo (o tempo é lido uma vez, como no desktop). */
function PlayingNow({ game }: { game: GameActivity }) {
  const [now] = useState(() => Date.now())
  const isApp = game.kind === 'app'
  return (
    <Box title={isApp ? 'Usando agora' : 'Jogando agora'}>
      <View style={styles.gameLine}>
        <Ionicons name={isApp ? 'code-slash' : 'game-controller'} size={16} color={colors.textBrand} />
        <Text numberOfLines={1} style={styles.game}>
          {game.name}
        </Text>
        {game.hide_time ? null : <Text style={styles.muted}>{activityElapsed(game.started_at, now)}</Text>}
      </View>
    </Box>
  )
}

/** "1:23 ━━━━──── 3:45", andando a cada segundo; sem duração, só o tempo tocado. */
function TrackProgressBar({ listening }: { listening: ListeningActivity }) {
  const now = useNow(1000)
  const progress = trackProgress(listening.started_at, listening.duration_ms, now)
  if (progress.ratio === null) return <Text style={[styles.muted, styles.time]}>{progress.elapsed}</Text>
  const percent = Math.round(progress.ratio * 100)
  return (
    <View style={styles.progress}>
      <Text style={styles.muted}>{progress.elapsed}</Text>
      <View
        accessible
        accessibilityRole="progressbar"
        accessibilityLabel="Progresso da música"
        accessibilityValue={{ min: 0, max: 100, now: percent, text: `${progress.elapsed} de ${progress.total}` }}
        style={styles.track}
      >
        <View style={[styles.fill, { width: `${percent}%` }]} />
      </View>
      <Text style={styles.muted}>{progress.total}</Text>
    </View>
  )
}

function TrackLines({ listening }: { listening: ListeningActivity }) {
  return (
    <View style={styles.song}>
      <View style={styles.cover}>
        <Ionicons name="musical-notes" size={20} color={colors.textBrand} />
      </View>
      <View style={styles.texts}>
        <Text numberOfLines={1} style={styles.game}>
          {listening.title}
        </Text>
        {listening.artist ? (
          <Text numberOfLines={1} style={styles.artist}>
            {listening.artist}
          </Text>
        ) : null}
        {listening.album ? (
          <Text numberOfLines={1} style={styles.muted}>
            {listening.album}
          </Text>
        ) : null}
      </View>
    </View>
  )
}

/** "Ouvindo Spotify": a música, o artista, o álbum e o tempo; no modo discreto, só o app. */
function ListeningNow({ listening }: { listening: ListeningActivity }) {
  const [choosing, setChoosing] = useState(false)
  return (
    <Box title={`Ouvindo ${listening.app}`}>
      {listening.details_hidden ? null : <TrackLines listening={listening} />}
      {listening.hide_time ? null : <TrackProgressBar listening={listening} />}
      {listening.details_hidden ? null : <TextLink title="Ouvir também" onPress={() => setChoosing(true)} />}
      {choosing ? <ListenAlsoSheet listening={listening} onClose={() => setChoosing(false)} /> : null}
    </Box>
  )
}

/** "Jogando agora" e "Ouvindo" no cartão de perfil; nada se não houver nenhum (ou na prévia, sem id). */
export function ProfileActivities({ userId }: { userId: string | undefined }) {
  useActivities(userId ? [userId] : [])
  const activity = useActivityStore((s) => (userId ? s.byUser[userId] : undefined))
  if (!activity) return null
  return (
    <View style={styles.list}>
      {activity.game ? <PlayingNow game={activity.game} /> : null}
      {activity.listening ? <ListeningNow listening={activity.listening} /> : null}
    </View>
  )
}

const styles = StyleSheet.create({
  list: { gap: spacing.sm },
  box: { gap: spacing.xs, padding: spacing.sm, borderRadius: radius.md, backgroundColor: colors.bgSurface },
  header: { color: colors.textMuted, fontSize: fontSize.xs, fontWeight: '700', textTransform: 'uppercase' },
  gameLine: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  game: { flexShrink: 1, color: colors.textStrong, fontSize: fontSize.md, fontWeight: '600' },
  artist: { color: colors.textNormal, fontSize: fontSize.sm },
  muted: { color: colors.textMuted, fontSize: fontSize.xs, fontVariant: ['tabular-nums'] },
  song: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  cover: { width: 40, height: 40, borderRadius: radius.sm, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.bgFloating },
  texts: { flex: 1, minWidth: 0 },
  time: { marginTop: spacing.xs },
  progress: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginTop: spacing.xs },
  track: { flex: 1, height: 4, borderRadius: 2, overflow: 'hidden', backgroundColor: colors.borderSubtle },
  fill: { height: '100%', borderRadius: 2, backgroundColor: colors.textNormal }
})
