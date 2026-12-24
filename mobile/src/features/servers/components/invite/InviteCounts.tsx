import { StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, spacing } from '../../../../shared/theme/tokens'
import type { InvitePreview } from '../../api/invites'
import { formatInviteCount } from '../../lib/invitePreview'

/** "● 3 online  ● 12 membros" do convite. */
export function InviteCounts({ preview, center = false }: { preview: Pick<InvitePreview, 'online_count' | 'member_count'>; center?: boolean }) {
  return (
    <View style={[styles.row, center && styles.center]}>
      <View style={styles.count}>
        <View style={[styles.dot, styles.online]} />
        <Text style={styles.text}>{formatInviteCount(preview.online_count, 'online', 'online')}</Text>
      </View>
      <View style={styles.count}>
        <View style={[styles.dot, styles.members]} />
        <Text style={styles.text}>{formatInviteCount(preview.member_count, 'membro', 'membros')}</Text>
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', flexWrap: 'wrap', columnGap: spacing.md },
  center: { justifyContent: 'center' },
  count: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  dot: { width: 8, height: 8, borderRadius: 4 },
  online: { backgroundColor: colors.green },
  members: { backgroundColor: colors.textSecondary },
  text: { color: colors.textMuted, fontSize: fontSize.xs }
})
