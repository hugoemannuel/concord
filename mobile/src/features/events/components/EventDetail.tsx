import { Ionicons } from '@expo/vector-icons'
import { useEffect, useState, type ReactNode } from 'react'
import { Image, StyleSheet, Text, View } from 'react-native'
import { showToast } from '../../../shared/store/toastStore'
import { colors, fontSize, radius, spacing } from '../../../shared/theme/tokens'
import { Button } from '../../../shared/ui/Button'
import { ensureMediaToken } from '../../chat/store/mediaToken'
import { eventBannerUrl, fetchGoing, type EventGoing, type ServerEvent } from '../api/events'
import { durationLabel, endTimeLabel, formatWhen, goingText, nextRsvp, recurrenceLabel, roomText } from '../lib/eventText'
import { useEventsStore } from '../store/eventsStore'

function Fact({ icon, children }: { icon: keyof typeof Ionicons.glyphMap; children: ReactNode }) {
  return (
    <View style={styles.fact}>
      <Ionicons name={icon} size={16} color={colors.textMuted} />
      <Text style={styles.factText}>{children}</Text>
    </View>
  )
}

function Banner({ bannerId }: { bannerId: string | null }) {
  const [src, setSrc] = useState<string | null>(null)
  useEffect(() => {
    if (!bannerId) return
    let alive = true
    ensureMediaToken()
      .then((token) => alive && setSrc(eventBannerUrl(bannerId, token)))
      .catch(() => undefined)
    return () => {
      alive = false
    }
  }, [bannerId])
  return src ? <Image source={{ uri: src }} style={styles.banner} resizeMode="cover" accessibilityIgnoresInvertColors /> : null
}

function Rsvp({ event }: { event: ServerEvent }) {
  const [busy, setBusy] = useState(false)
  async function answer(clicked: boolean): Promise<void> {
    setBusy(true)
    try {
      await useEventsStore.getState().respond(event.server_id, event.id, nextRsvp(event.my_rsvp, clicked))
    } catch {
      showToast('Não foi possível responder. Tente de novo.', 'error')
    }
    setBusy(false)
  }
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel="Você vai?" style={styles.rsvp}>
      <View style={styles.rsvpCell}>
        <Button title="Vou" variant={event.my_rsvp === true ? 'primary' : 'secondary'} onPress={() => void answer(true)} disabled={busy} />
      </View>
      <View style={styles.rsvpCell}>
        <Button title="Não vou" variant={event.my_rsvp === false ? 'danger' : 'secondary'} onPress={() => void answer(false)} disabled={busy} />
      </View>
    </View>
  )
}

function GoingPeople({ event }: { event: ServerEvent }) {
  const [people, setPeople] = useState<EventGoing[]>([])
  useEffect(() => {
    let alive = true
    fetchGoing(event.server_id, event.id)
      .then((list) => alive && setPeople(list))
      .catch(() => undefined)
    return () => {
      alive = false
    }
  }, [event.server_id, event.id, event.going_count])
  if (people.length === 0) return null
  return (
    <View accessibilityLabel="Quem vai" style={styles.people}>
      {people.map((p) => (
        <Text key={p.user_id} style={styles.person} numberOfLines={1}>
          {p.display_name || p.username}
        </Text>
      ))}
    </View>
  )
}

/** O evento aberto: banner, quando e onde, descrição, minha resposta e quem vai. */
export function EventDetail({ event, roomName, onJoinRoom }: { event: ServerEvent; roomName: string | null; onJoinRoom?: (channelId: string) => void }) {
  const room = event.voice_channel_id
  return (
    <View style={styles.detail}>
      <Banner bannerId={event.banner_id} />
      <Text accessibilityRole="header" style={styles.title}>
        {event.title}
      </Text>
      <Text style={styles.muted}>{goingText(event.going_count)}</Text>
      <Fact icon="calendar-outline">{`${formatWhen(event.next_start_at)} · ${recurrenceLabel(event.recurrence, new Date(event.starts_at))}`}</Fact>
      <Fact icon="time-outline">{`Dura ${durationLabel(event.duration_minutes)}, até ${endTimeLabel(event.next_start_at, event.duration_minutes)}`}</Fact>
      <Fact icon="volume-medium-outline">{roomText(room, roomName)}</Fact>
      {event.game_name ? <Fact icon="game-controller-outline">{event.game_name}</Fact> : null}
      {event.description ? <Text style={styles.description}>{event.description}</Text> : null}
      <Rsvp event={event} />
      {/* A sala só libera quem disse Vou (backend/internal/event/rooms.go). */}
      {room && onJoinRoom && event.my_rsvp === true ? <Button title="Entrar na sala" onPress={() => onJoinRoom(room)} /> : null}
      <GoingPeople event={event} />
    </View>
  )
}

const styles = StyleSheet.create({
  detail: { gap: spacing.sm },
  banner: { width: '100%', aspectRatio: 16 / 9, borderRadius: radius.lg, backgroundColor: colors.bgAccent },
  title: { color: colors.textStrong, fontSize: fontSize.lg, fontWeight: '700' },
  muted: { color: colors.textMuted, fontSize: fontSize.sm },
  fact: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm },
  factText: { flex: 1, color: colors.textNormal, fontSize: fontSize.sm },
  description: { color: colors.textNormal, fontSize: fontSize.sm },
  rsvp: { flexDirection: 'row', gap: spacing.sm },
  rsvpCell: { flex: 1 },
  people: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs },
  person: { maxWidth: '100%', color: colors.textNormal, fontSize: fontSize.xs, paddingHorizontal: spacing.sm, paddingVertical: 4, borderRadius: radius.md, backgroundColor: colors.bgAccent }
})
