import { memo } from 'react'
import { SwipeAction } from '../../../shared/ui/SwipeAction'
import { useAuthStore } from '../../auth/store/authStore'
import { groupCallSubtitle } from '../../call/lib/groupCalls'
import { useGroupCallStore } from '../../call/store/groupCallStore'
import { usePresenceStore } from '../../friends/store/presenceStore'
import { markDmRead } from '../../notifications/lib/markRead'
import { peerNameStyle } from '../../personalNotes/lib/friendNameStyle'
import { useFriendNicknameStore } from '../../personalNotes/store/friendNicknameStore'
import type { ConversationSummary } from '../api/conversations'
import { conversationSubtitle, conversationTitle } from '../lib/conversationList'
import { ConversationRow } from './ConversationRow'

interface DmRowProps {
  conversation: ConversationSummary
  onOpen: (conversation: ConversationSummary, title: string) => void
  /** Segurar: as opções da conversa. */
  onMenu: (conversation: ConversationSummary, title: string) => void
}

/**
 * Uma conversa da lista. Lê sozinha o status e a chamada dela: mudou uma pessoa, redesenha uma linha. Com não lidas, arrastar para a
 * esquerda marca como lida (também no menu).
 */
export const DmRow = memo(function DmRow({ conversation, onOpen, onMenu }: DmRowProps) {
  const other = conversation.type === 'dm' ? conversation.other_user : undefined
  const myId = useAuthStore((s) => s.user?.id)
  const nicknames = useFriendNicknameStore((s) => s.nicknames)
  const call = useGroupCallStore((s) => s.calls[conversation.id])
  const presence = usePresenceStore((s) => (other ? (s.statuses[other.id] ?? 'offline') : 'none'))
  const title = conversationTitle(conversation, myId, nicknames)
  return (
    <SwipeAction direction="left" icon="checkmark-done" enabled={conversation.unread_count > 0} onTrigger={() => void markDmRead(conversation.id)} testID={`lida-${conversation.id}`}>
      <ConversationRow
        title={title}
        titleStyle={peerNameStyle(other, nicknames)}
        subtitle={groupCallSubtitle(call) ?? conversationSubtitle(conversation)}
        avatarUri={conversation.type === 'group' ? conversation.icon_url : other?.avatar_url}
        decorationUrl={other?.avatar_decoration_url}
        nameplateUrl={other?.nameplate_url}
        activityUserId={other?.id}
        presence={presence}
        unread={conversation.unread_count}
        onPress={() => onOpen(conversation, title)}
        onLongPress={() => onMenu(conversation, title)}
      />
    </SwipeAction>
  )
})
