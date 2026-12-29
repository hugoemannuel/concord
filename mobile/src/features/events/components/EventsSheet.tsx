import { Ionicons } from '@expo/vector-icons'
import { useEffect, useState } from 'react'
import { Pressable, StyleSheet, Text, View } from 'react-native'
import { onWsEvent } from '../../../shared/api/ws'
import { colors, fontSize, MIN_TOUCH, radius, spacing } from '../../../shared/theme/tokens'
import { Banner } from '../../../shared/ui/Banner'
import { Button } from '../../../shared/ui/Button'
import { ModalSheet } from '../../../shared/ui/ModalSheet'
import type { ServerEvent } from '../api/events'
import { useEventAccess } from '../hooks/useEventAccess'
import { goingText } from '../lib/eventText'
import { formatWhen } from '../lib/eventTime'
import { recurrenceLabel } from '../lib/recurrence'
import { useEventsStore } from '../store/eventsStore'
import { EventAdminActions } from './EventAdminActions'
import { EventDetail } from './EventDetail'
import { EventForm } from './EventForm'

interface EventsSheetProps {
  serverId: string
  onClose: () => void
  /** Nome do canal de voz (a sala aberta do evento). */
  roomNameOf: (channelId: string) => string | null
  onJoinRoom?: (channelId: string) => void
}

function EventRow({ event, onPress }: { event: ServerEvent; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={event.my_rsvp === true ? `${event.title}, você vai` : event.title} onPress={onPress} style={({ pressed }) => [styles.row, pressed && styles.pressed]}>
      <View style={styles.rowText}>
        <Text style={styles.rowTitle} numberOfLines={1}>
          {event.title}
        </Text>
        <Text style={styles.rowSub}>{formatWhen(event.next_start_at)}</Text>
        <Text style={styles.rowMeta}>{`${recurrenceLabel(event.recurrence, new Date(event.starts_at))} · ${goingText(event.going_count)}`}</Text>
      </View>
      {event.my_rsvp === true ? <Ionicons name="checkmark-circle" size={22} color={colors.green} /> : null}
    </Pressable>
  )
}

type Load = 'loading' | 'ready' | 'error'

/** Eventos do servidor: a lista e, ao tocar, o detalhe (com o formulário de criar e editar para quem pode). */
export function EventsSheet({ serverId, onClose, roomNameOf, onJoinRoom }: EventsSheetProps) {
  const events = useEventsStore((s) => s.byServer[serverId])
  const [status, setStatus] = useState<Load>('loading')
  const [openId, setOpenId] = useState<string | null>(null)
  const [editing, setEditing] = useState<ServerEvent | 'new' | null>(null)
  const access = useEventAccess(serverId)

  const load = (): void => {
    setStatus('loading')
    useEventsStore
      .getState()
      .load(serverId)
      .then(() => setStatus('ready'), () => setStatus('error'))
  }
  useEffect(load, [serverId]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => onWsEvent((event) => useEventsStore.getState().applyWsEvent(event)), [])

  const open = events?.find((e) => e.id === openId) ?? null
  if (editing) {
    return (
      <EventForm
        serverId={serverId}
        event={editing === 'new' ? undefined : editing}
        onClose={() => setEditing(null)}
        onSaved={(saved) => {
          setOpenId(saved.id)
          setEditing(null)
        }}
      />
    )
  }
  if (open) {
    return (
      <ModalSheet title="Evento" onClose={onClose} onBack={() => setOpenId(null)}>
        <Button title="Voltar à lista" variant="secondary" onPress={() => setOpenId(null)} />
        <EventDetail event={open} roomName={open.voice_channel_id ? roomNameOf(open.voice_channel_id) : null} onJoinRoom={onJoinRoom} />
        <EventAdminActions event={open} access={access} onEdit={() => setEditing(open)} />
      </ModalSheet>
    )
  }
  return (
    <ModalSheet title="Eventos" onClose={onClose}>
      {access?.create ? <Button title="Criar evento" variant="contrast" onPress={() => setEditing('new')} /> : null}
      {status === 'error' && !events ? (
        <>
          <Banner message="Não foi possível carregar os eventos." />
          <Button title="Tentar de novo" variant="secondary" onPress={load} />
        </>
      ) : null}
      {!events && status === 'loading' ? <Text style={styles.note}>Carregando eventos…</Text> : null}
      {events?.length === 0 ? <Text style={styles.note}>Nenhum evento marcado</Text> : null}
      {events?.map((e) => <EventRow key={e.id} event={e} onPress={() => setOpenId(e.id)} />)}
    </ModalSheet>
  )
}

const styles = StyleSheet.create({
  note: { color: colors.textMuted, fontSize: fontSize.sm },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, minHeight: MIN_TOUCH, padding: spacing.md, borderRadius: radius.lg, backgroundColor: colors.bgAccent },
  pressed: { opacity: 0.75 },
  rowText: { flex: 1, minWidth: 0 },
  rowTitle: { color: colors.textStrong, fontSize: fontSize.md, fontWeight: '600' },
  rowSub: { color: colors.textNormal, fontSize: fontSize.xs },
  rowMeta: { color: colors.textMuted, fontSize: fontSize.xs }
})
