import { useState } from 'react'
import { StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, spacing } from '../../../shared/theme/tokens'
import { Banner } from '../../../shared/ui/Banner'
import { friendName } from '../../personalNotes/lib/friendNames'
import { peerNameStyle } from '../../personalNotes/lib/friendNameStyle'
import { useFriendNicknameStore } from '../../personalNotes/store/friendNicknameStore'
import { getOrCreateConversationWith, type ConversationPerson } from '../api/conversations'
import { ConversationRow } from './ConversationRow'
import type { OpenConversationArgs } from './DirectMessages'

/** Amigos que a busca achou e ainda não têm conversa comigo: o toque cria a DM. */
export function OfferedFriends({ friends, onOpenConversation }: { friends: ConversationPerson[]; onOpenConversation: (args: OpenConversationArgs) => void }) {
  const nicknames = useFriendNicknameStore((s) => s.nicknames)
  const [failed, setFailed] = useState(false)

  async function open(friend: ConversationPerson): Promise<void> {
    setFailed(false)
    try {
      const { id } = await getOrCreateConversationWith(friend.id)
      onOpenConversation({ id, title: friendName(friend, nicknames), type: 'dm' })
    } catch {
      setFailed(true)
    }
  }

  if (friends.length === 0) return null
  return (
    <View>
      <Text style={styles.section}>Amigos</Text>
      {friends.map((friend) => (
        <ConversationRow
          key={friend.id}
          title={friendName(friend, nicknames)}
          titleStyle={peerNameStyle(friend, nicknames)}
          avatarUri={friend.avatar_url}
          decorationUrl={friend.avatar_decoration_url}
          onPress={() => void open(friend)}
        />
      ))}
      {failed ? <Banner message="Não foi possível abrir a conversa." /> : null}
    </View>
  )
}

const styles = StyleSheet.create({
  section: { color: colors.textMuted, fontSize: fontSize.xs, fontWeight: '700', paddingHorizontal: spacing.md, paddingVertical: spacing.sm }
})
