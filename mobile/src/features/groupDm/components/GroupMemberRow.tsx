import { Ionicons } from '@expo/vector-icons'
import { Pressable, StyleSheet, View } from 'react-native'
import { colors, fontSize, MIN_TOUCH, radius, spacing } from '../../../shared/theme/tokens'
import { IconButton } from '../../../shared/ui/IconButton'
import { Nameplate } from '../../../shared/ui/Nameplate'
import type { ConversationPerson } from '../../chat/api/conversations'
import { ConversationAvatar } from '../../chat/components/ConversationAvatar'
import { StyledName } from '../../profile/components/name/StyledName'
import { STATUS_LABEL, type PresenceStatus } from '../../friends/lib/presenceStatus'

interface GroupMemberRowProps {
  /** Já vem com o apelido que dei, se houver. */
  member: ConversationPerson
  status: PresenceStatus
  owner: boolean
  onOpenProfile?: () => void
  /** Só o dono remove, e ninguém remove a si mesmo. */
  onRemove?: () => void
}

/** Um participante na lista do grupo: tocar abre o perfil. */
export function GroupMemberRow({ member, status, owner, onOpenProfile, onRemove }: GroupMemberRowProps) {
  const name = member.display_name
  const label = [name, STATUS_LABEL[status], owner && 'Dono do grupo'].filter(Boolean).join(', ')
  return (
    <View style={styles.row}>
      <Nameplate url={member.nameplate_url} fade={colors.bgFloating} />
      <Pressable accessibilityRole="button" accessibilityLabel={label} disabled={!onOpenProfile} onPress={onOpenProfile} style={({ pressed }) => [styles.person, pressed && styles.pressed]}>
        <ConversationAvatar name={name} uri={member.avatar_url} decorationUrl={member.avatar_decoration_url} status={status} cutout={colors.bgFloating} />
        <StyledName name={name} userId={member.id} nameStyle={member.name_style} style={[styles.name, status === 'offline' && styles.offline]} />
        {owner ? <Ionicons testID="dono-do-grupo" name="ribbon" size={16} color={colors.yellow} /> : null}
      </Pressable>
      {onRemove ? <IconButton icon="close" label={`Remover ${name} do grupo`} onPress={onRemove} /> : null}
    </View>
  )
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', overflow: 'hidden', borderRadius: radius.md },
  person: { flex: 1, minWidth: 0, minHeight: MIN_TOUCH + 4, flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingHorizontal: spacing.sm, borderRadius: radius.md },
  pressed: { opacity: 0.75 },
  name: { flexShrink: 1, color: colors.textStrong, fontSize: fontSize.md, fontWeight: '500' },
  offline: { color: colors.textFaint }
})
