import { Ionicons } from '@expo/vector-icons'
import { StyleSheet, View } from 'react-native'
import { colors, fontSize, spacing } from '../../../shared/theme/tokens'
import { Avatar } from '../../../shared/ui/Avatar'
import type { VoiceRosterMember } from '../../call/lib/voiceRoster'
import { GuestBadge } from '../../guests/components/GuestBadge'
import { GUEST_COPY } from '../../guests/lib/guestCopy'
import { StyledName } from '../../profile/components/name/StyledName'

/** O ícone que mostra o estado da voz: ensurdecido pesa mais que silenciado; o do servidor fica em vermelho. */
function voiceIcon(member: VoiceRosterMember): { name: keyof typeof Ionicons.glyphMap; label: string; color: string } | null {
  const v = member.voice
  if (v.serverDeafened || v.deafened) return { name: 'headset', label: 'ensurdecido', color: v.serverDeafened ? colors.textDanger : colors.interactiveMuted }
  if (v.serverMuted || v.muted) return { name: 'mic-off', label: 'silenciado', color: v.serverMuted ? colors.textDanger : colors.interactiveMuted }
  return null
}

/** Uma pessoa embaixo do canal de voz: foto (o GIF fica parado na lista), nome e microfone/fone. */
export function VoiceMemberRow({ member }: { member: VoiceRosterMember }) {
  const icon = voiceIcon(member)
  // A linha é lida de uma vez: o selo e o ícone entram no rótulo.
  const label = [member.display_name, member.guest && GUEST_COPY.badge, icon?.label].filter(Boolean).join(', ')
  return (
    <View accessible accessibilityLabel={label} style={styles.row}>
      <Avatar name={member.display_name} uri={member.avatar_url} size={24} decorationUrl={member.avatar_decoration_url} />
      <StyledName name={member.display_name} userId={member.id} nameStyle={member.name_style} style={styles.name} />
      {member.guest ? <GuestBadge /> : null}
      {icon ? <Ionicons name={icon.name} size={14} color={icon.color} /> : null}
    </View>
  )
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, minHeight: 32, paddingLeft: spacing.xxl + spacing.sm, paddingRight: spacing.sm },
  name: { flexShrink: 1, color: colors.textSecondary, fontSize: fontSize.sm, fontWeight: '500' }
})
