import { ActivityIndicator, StyleSheet, Text, View } from 'react-native'
import { useNow } from '../../../shared/hooks/useNow'
import { colors, fontSize, MIN_TOUCH, radius, spacing } from '../../../shared/theme/tokens'
import { Button } from '../../../shared/ui/Button'
import { LoadFailed } from '../../../shared/ui/LoadFailed'
import type { GuestInviteGuest, GuestInviteSummary } from '../api/guestInvites'
import type { GuestInvitesState } from '../hooks/useGuestInvites'
import { GUEST_COPY } from '../lib/guestCopy'
import { timeLeftLabel } from '../lib/guestTime'

function GuestRow({ guest, onRemove }: { guest: GuestInviteGuest; onRemove: () => void }) {
  return (
    <View style={styles.guest}>
      <Text style={styles.name} numberOfLines={1}>
        {guest.display_name}
      </Text>
      {guest.ended_at ? <Text style={styles.muted}>{GUEST_COPY.removed}</Text> : <Button title={GUEST_COPY.remove} label={`${GUEST_COPY.remove} ${guest.display_name}`} variant="secondary" onPress={onRemove} />}
    </View>
  )
}

function InviteCard({ invite, now, state }: { invite: GuestInviteSummary; now: number; state: GuestInvitesState }) {
  return (
    <View style={styles.card}>
      <Text style={styles.time}>{GUEST_COPY.expiresIn(timeLeftLabel(invite.expires_at, now))}</Text>
      {invite.guests.length === 0 ? <Text style={styles.muted}>{GUEST_COPY.nobodyYet}</Text> : null}
      {invite.guests.map((guest) => (
        <GuestRow key={guest.user_id} guest={guest} onRemove={() => void state.remove(invite.server_id, guest.user_id)} />
      ))}
      <Button title={GUEST_COPY.revoke} variant="danger" onPress={() => void state.revoke(invite.id)} />
      <Text style={styles.muted}>{GUEST_COPY.revokeHint}</Text>
    </View>
  )
}

function Body({ state }: { state: GuestInvitesState }) {
  const now = useNow()
  if (state.list === 'loading') return <ActivityIndicator accessibilityLabel="Carregando" color={colors.textMuted} />
  if (state.list === 'failed') return <LoadFailed text={GUEST_COPY.listFailed} onRetry={() => void state.reload()} />
  if (state.invites.length === 0) return <Text style={styles.muted}>{GUEST_COPY.noActive}</Text>
  return state.invites.map((invite) => <InviteCard key={invite.id} invite={invite} now={now} state={state} />)
}

/** Os links ativos do canal, com quem entrou por cada um. */
export function GuestInviteList({ state }: { state: GuestInvitesState }) {
  return (
    <View style={styles.section}>
      <Text accessibilityRole="header" style={styles.heading}>
        {GUEST_COPY.activeTitle}
      </Text>
      <Body state={state} />
    </View>
  )
}

const styles = StyleSheet.create({
  section: { gap: spacing.sm },
  heading: { color: colors.textSecondary, fontSize: fontSize.sm, fontWeight: '700' },
  card: { gap: spacing.sm, padding: spacing.md, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.borderSubtle },
  time: { color: colors.textStrong, fontSize: fontSize.sm, fontWeight: '600' },
  guest: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.sm, minHeight: MIN_TOUCH },
  name: { flex: 1, color: colors.textNormal, fontSize: fontSize.sm },
  muted: { color: colors.textMuted, fontSize: fontSize.xs }
})
