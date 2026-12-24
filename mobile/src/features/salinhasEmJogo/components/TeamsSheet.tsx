import { StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, MIN_TOUCH, radius, spacing } from '../../../shared/theme/tokens'
import { Avatar } from '../../../shared/ui/Avatar'
import { Button } from '../../../shared/ui/Button'
import { IconButton } from '../../../shared/ui/IconButton'
import { ModalSheet } from '../../../shared/ui/ModalSheet'
import type { MatchView } from '../api/salinhas'
import type { MatchActions } from '../hooks/useMatchActions'
import { isCaptain, mySeat, startsLabel } from '../lib/matches'
import { teams, type TeamColumn, type TeamSlot } from '../lib/team'

function slotStatus(slot: TeamSlot): string | null {
  if (slot.free) return 'esperando alguém'
  return slot.userId ? 'confirmado' : null
}

function SlotRow({ slot, onKick }: { slot: TeamSlot; onKick: () => void }) {
  const status = slotStatus(slot)
  return (
    <View style={[styles.slot, !slot.free && styles.taken]}>
      {slot.userId ? <Avatar name={slot.name} uri={slot.avatarUrl} size={28} /> : <View style={[styles.dot, slot.placeholder ? styles.dotTaken : styles.dotFree]} />}
      <Text numberOfLines={1} style={[styles.name, slot.free && styles.muted]}>
        {slot.name}
        {slot.me ? ' (você)' : ''}
      </Text>
      {slot.tag ? <Text style={styles.tag}>{slot.tag}</Text> : null}
      {status ? <Text style={[styles.status, !slot.free && styles.ok]}>{status}</Text> : null}
      {slot.canKick ? <IconButton icon="close" label={`Tirar ${slot.name} do time`} onPress={onKick} /> : null}
    </View>
  )
}

function TeamList({ col, onKick }: { col: TeamColumn; onKick: (userId: string) => void }) {
  return (
    <View style={styles.team}>
      <View style={styles.head}>
        {col.server ? <Avatar name={col.server.name} uri={col.server.icon_url} size={28} square /> : null}
        <Text numberOfLines={1} style={[styles.server, !col.server && styles.muted]}>
          {col.server?.name ?? 'Esperando rival'}
        </Text>
        <Text style={styles.status}>
          {col.filled} de {col.size}
        </Text>
      </View>
      {col.slots.map((slot) => (
        <SlotRow key={slot.key} slot={slot} onKick={() => slot.userId && onKick(slot.userId)} />
      ))}
    </View>
  )
}

/** "Times da partida": os dois lados, quem confirmou e as vagas que faltam. */
export function TeamsSheet({ match, me, actions, onClose }: { match: MatchView; me: string | null; actions: MatchActions; onClose: () => void }) {
  const canLeave = match.status === 'open' && Boolean(mySeat(match, me)) && !isCaptain(match, me)
  return (
    <ModalSheet title="Times da partida" onClose={onClose}>
      <Text style={styles.sub}>
        {match.game} · {startsLabel(match.starts_at)} · call {match.channel_name}
      </Text>
      {teams(match, me).map((col) => (
        <TeamList key={col.side} col={col} onKick={(userId) => void actions.kick(match, userId)} />
      ))}
      <Text style={styles.help}>Quem criou a partida (e quem aceitou, no outro time) pode tirar alguém do time. A vaga volta a ficar aberta.</Text>
      {canLeave ? <Button title="Sair do time" variant="secondary" loading={actions.busy === match.id} onPress={() => void actions.release(match)} /> : null}
    </ModalSheet>
  )
}

const styles = StyleSheet.create({
  sub: { color: colors.textSecondary, fontSize: fontSize.sm },
  help: { color: colors.textMuted, fontSize: fontSize.xs },
  team: { gap: spacing.xs, padding: spacing.md, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.borderSubtle },
  head: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginBottom: spacing.xs },
  server: { flex: 1, color: colors.textStrong, fontSize: fontSize.sm, fontWeight: '700' },
  slot: { minHeight: MIN_TOUCH, flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingHorizontal: spacing.sm, borderRadius: radius.md },
  taken: { backgroundColor: colors.bgSurface },
  dot: { width: 28, height: 28, borderRadius: 14 },
  dotTaken: { backgroundColor: colors.bgAccent },
  dotFree: { borderWidth: 2, borderStyle: 'dashed', borderColor: colors.borderStrong },
  name: { flex: 1, color: colors.textNormal, fontSize: fontSize.sm, fontWeight: '600' },
  muted: { color: colors.textMuted, fontWeight: '400' },
  tag: { overflow: 'hidden', paddingHorizontal: spacing.xs, borderRadius: radius.sm, backgroundColor: colors.bgAccent, color: colors.textSecondary, fontSize: 11, fontWeight: '700' },
  status: { color: colors.textMuted, fontSize: fontSize.xs },
  ok: { color: colors.textPositive }
})
