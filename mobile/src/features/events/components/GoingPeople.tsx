import { useEffect, useState } from 'react'
import { StyleSheet, Text, View } from 'react-native'
import { useNow } from '../../../shared/hooks/useNow'
import { colors, fontSize, radius, spacing } from '../../../shared/theme/tokens'
import { useActivities } from '../../activity/hooks/useActivities'
import { useActivityStore } from '../../activity/store/activityStore'
import { fetchGoing, type EventGoing, type ServerEvent } from '../api/events'
import { isPlayingGame } from '../lib/eventGame'
import { isRunning } from '../lib/running'

const NOBODY: EventGoing[] = []

/** Quem vai na ocorrência atual; recarrega quando a contagem muda. */
function useGoing({ server_id, id, going_count, next_start_at }: ServerEvent): EventGoing[] {
  const [people, setPeople] = useState<EventGoing[]>(NOBODY)
  useEffect(() => {
    if (going_count === 0) return setPeople(NOBODY)
    let alive = true
    fetchGoing(server_id, id)
      .then((list) => alive && setPeople(list))
      .catch(() => undefined)
    return () => {
      alive = false
    }
  }, [server_id, id, going_count, next_start_at])
  return people
}

/** Quem vai. Com o evento em andamento, quem está com o jogo do evento aberto ganha o selo "Jogando". */
export function GoingPeople({ event }: { event: ServerEvent }) {
  const people = useGoing(event)
  const now = useNow()
  // A atividade só importa para o selo: busca quando há jogo e o evento corre.
  const showGame = Boolean(event.game_name) && isRunning(event, new Date(now))
  useActivities(showGame ? people.map((p) => p.user_id) : [])
  const activity = useActivityStore((s) => s.byUser)
  if (people.length === 0) return null
  return (
    <View accessibilityLabel="Quem vai" style={styles.people}>
      {people.map((p) => (
        <View key={p.user_id} style={styles.person}>
          <Text style={styles.name} numberOfLines={1}>
            {p.display_name || p.username}
          </Text>
          {showGame && isPlayingGame(activity[p.user_id]?.game?.name, event.game_name) ? <Text style={styles.playing}>Jogando</Text> : null}
        </View>
      ))}
    </View>
  )
}

const styles = StyleSheet.create({
  people: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs },
  person: { maxWidth: '100%', flexDirection: 'row', alignItems: 'center', gap: spacing.xs, paddingHorizontal: spacing.sm, paddingVertical: 4, borderRadius: radius.md, backgroundColor: colors.bgAccent },
  name: { flexShrink: 1, color: colors.textNormal, fontSize: fontSize.xs },
  playing: { color: colors.green, fontSize: fontSize.xs, fontWeight: '700' }
})
