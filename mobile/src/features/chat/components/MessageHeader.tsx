import { Ionicons } from '@expo/vector-icons'
import { StyleSheet, Text, View } from 'react-native'
import { legible } from '../../../shared/theme/legible'
import { colors, fontSize, spacing } from '../../../shared/theme/tokens'
import { AuthorTag } from '../../botMessages/components/AuthorTag'
import { authorTag } from '../../botMessages/lib/richMessage'
import { ExpiryMark } from '../../disappearing/components/ExpiryMark'
import { ProfileTap } from '../../profile/components/ProfileTap'
import { nameColorOf } from '../../profile/lib/cardName'
import { UserServerTag } from '../../serverprofile/components/ServerTagChip'
import { RoleIcon } from '../../servers/components/roles/RoleIcon'
import { RoleName } from '../../servers/components/roles/RoleName'
import type { Message } from '../api/messages'
import { timeLabel } from '../lib/dayLabel'
import { useMessageTextInfo } from './markdown/messageTextContext'

/** De quem é o perfil que o nome e a foto abrem: webhook não tem perfil. */
export const personIdOf = (message: Message): string | undefined => (message.webhook_id ? undefined : message.author_id)

/** O alfinete amarelo da mensagem fixada: ao lado da hora ou, na continuação de um bloco, em cima do texto. */
export function PinnedBadge({ message }: { message: Message }) {
  if (!message.pinned_at) return null
  return (
    <View accessible accessibilityLabel="Mensagem fixada" style={styles.pinned}>
      <Ionicons name="pin" size={12} color={colors.textWarning} />
      <Text style={styles.pinnedText}>fixada</Text>
    </View>
  )
}

/** A cor do nome sem cor de cargo: a do estilo que a pessoa escolheu, se ela não tem apelido no servidor. */
function ownColor(message: Message, nickname: string | undefined): string {
  const own = nickname ? null : message.author?.name_style
  return own ? legible(nameColorOf(own, colors.textStrong)) : colors.textStrong
}

interface MessageHeaderProps {
  message: Message
  name: string
  timeZone?: string
  onOpenProfile?: (userId: string) => void
}

/** Nome (na cor do cargo e com o ícone dele, em canal), selo de bot ou webhook, hora e o relógio de quem expira. */
export function MessageHeader({ message, name, timeZone, onOpenProfile }: MessageHeaderProps) {
  const personId = personIdOf(message)
  const info = useMessageTextInfo()
  const look = info?.looks?.get(personId ?? '')
  return (
    <View style={styles.head}>
      <View style={styles.name}>
        <ProfileTap userId={personId} label={name} onOpen={onOpenProfile}>
          <RoleName name={name} role={look?.colorRole} style={[styles.author, { color: ownColor(message, info?.nicknames?.[personId ?? '']) }]} />
        </ProfileTap>
      </View>
      <UserServerTag userId={personId} />
      <AuthorTag tag={authorTag(message)} />
      <RoleIcon role={look?.iconRole} />
      <Text style={styles.time}>{timeLabel(message.created_at, new Date(), timeZone)}</Text>
      <ExpiryMark expiresAt={message.expires_at} />
      <PinnedBadge message={message} />
    </View>
  )
}

const styles = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  name: { flexShrink: 1 },
  author: { fontSize: fontSize.md, fontWeight: '700' },
  time: { color: colors.textFaint, fontSize: fontSize.xs },
  pinned: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  pinnedText: { color: colors.textWarning, fontSize: fontSize.xs, fontWeight: '500' }
})
