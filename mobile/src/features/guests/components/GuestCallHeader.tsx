import { StyleSheet, Text, View } from 'react-native'
import { useNow } from '../../../shared/hooks/useNow'
import { colors, fontSize, spacing } from '../../../shared/theme/tokens'
import { IconButton } from '../../../shared/ui/IconButton'
import type { GuestPass } from '../api/guestInvites'
import { GUEST_COPY } from '../lib/guestCopy'
import { timeLeftLabel } from '../lib/guestTime'
import { GuestBadge } from './GuestBadge'

interface GuestCallHeaderProps {
  pass: GuestPass
  /** Quem tem conta: volta ao app sem cair da call. */
  onBack?: () => void
  /** O X de sair (visitante sem conta, que não tem o resto do app). */
  onClose?: () => void
}

/** O topo da call de visitante: canal, servidor, selo e quanto falta do acesso. */
export function GuestCallHeader({ pass, onBack, onClose }: GuestCallHeaderProps) {
  const now = useNow(30_000)
  return (
    <View style={styles.header}>
      {onBack ? <IconButton icon="chevron-down" label="Voltar" onPress={onBack} /> : null}
      <View style={styles.texts}>
        <Text accessibilityRole="header" style={styles.channel} numberOfLines={1}>
          {pass.channel_name}
        </Text>
        <Text style={styles.server} numberOfLines={1}>
          {pass.server_name}
        </Text>
        <View style={styles.meta}>
          <GuestBadge />
          <Text style={styles.time}>{GUEST_COPY.timeLeft(timeLeftLabel(pass.expires_at, now))}</Text>
        </View>
      </View>
      {onClose ? <IconButton icon="close" label={GUEST_COPY.closeLabel} onPress={onClose} /> : null}
    </View>
  )
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm, padding: spacing.md, borderBottomWidth: 1, borderBottomColor: colors.borderSubtle },
  texts: { flex: 1, gap: 2 },
  channel: { color: colors.textStrong, fontSize: fontSize.lg, fontWeight: '700' },
  server: { color: colors.textMuted, fontSize: fontSize.sm },
  meta: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: spacing.sm, marginTop: spacing.xs },
  time: { color: colors.textSecondary, fontSize: fontSize.xs }
})
