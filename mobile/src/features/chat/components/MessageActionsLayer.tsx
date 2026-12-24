import { StyleSheet, Text } from 'react-native'
import { colors, fontSize } from '../../../shared/theme/tokens'
import { ConfirmSheet } from '../../../shared/ui/ConfirmSheet'
import { ReminderSheet } from '../../agenda/components/ReminderSheet'
import { useAgendaStore } from '../../agenda/store/agendaStore'
import { useMessageFavoritesStore } from '../../messageFavorites/store/messageFavoritesStore'
import { ReportSheet } from '../../reports/components/ReportSheet'
import { CreateTopicSheet } from '../../topics/components/TopicFormSheet'
import { useTopicMenu } from '../../topics/hooks/useTopicMenu'
import type { MessageActions } from '../hooks/useMessageActions'
import type { ChatPermissions } from '../lib/chatPermissions'
import { messageMenuGroups, QUICK_REACTIONS } from '../lib/messageMenu'
import { messagePreview } from '../lib/messagePreview'
import { EmojiPickerSheet } from './EmojiPickerSheet'
import { ForwardSheet } from './ForwardSheet'
import { MessageActionsSheet } from './MessageActionsSheet'

interface MessageActionsLayerProps {
  actions: MessageActions
  meId: string | undefined
  permissions: ChatPermissions
  /** Servidor do canal (os emojis dele primeiro no seletor de reação). */
  serverId?: string
}

/** As folhas das ações da mensagem: o menu, o seletor de emoji para reagir, a confirmação de excluir, a denúncia e o tópico novo. */
export function MessageActionsLayer({ actions, meId, permissions, serverId }: MessageActionsLayerProps) {
  const favorites = useMessageFavoritesStore((s) => s.ids)
  const { menuFor, pickerFor, deleting, reporting, reminding } = actions
  const hasReminder = useAgendaStore((s) => s.reminders.some((r) => r.message_id === menuFor?.id && !r.fired_at))
  const topicMenu = useTopicMenu()
  return (
    <>
      {menuFor ? (
        <MessageActionsSheet
          groups={messageMenuGroups(menuFor, { meId, permissions, isFavorite: Boolean(favorites[menuFor.id]), hasReminder })}
          quickReactions={permissions.canReact ? QUICK_REACTIONS : []}
          myReactions={(menuFor.reactions ?? []).filter((r) => meId && r.user_ids.includes(meId)).map((r) => r.emoji)}
          onReact={(emoji) => actions.toggleReaction(menuFor, emoji)}
          onAction={(action) => {
            if (!topicMenu.run(menuFor, action)) actions.runAction(menuFor, action)
          }}
          onClose={actions.closeMenu}
        />
      ) : null}
      {topicMenu.source?.channel_id ? <CreateTopicSheet channelId={topicMenu.source.channel_id} source={topicMenu.source} onClose={topicMenu.close} /> : null}
      {pickerFor ? <EmojiPickerSheet title="Adicionar reação" serverId={serverId} allowExternal={permissions.canUseExternalEmojis} superReaction={{ initial: actions.pickerSuper }} onSelect={(emoji, form) => actions.toggleReaction(pickerFor, emoji, form)} onClose={actions.closePicker} /> : null}
      {actions.forwarding ? <ForwardSheet message={actions.forwarding} onClose={actions.closeForward} /> : null}
      {reminding ? <ReminderSheet messageId={reminding.id} onClose={actions.closeReminder} /> : null}
      {deleting ? (
        <ConfirmSheet title="Excluir mensagem" confirmLabel="Excluir" onConfirm={actions.confirmDelete} onClose={actions.closeDelete}>
          Tem certeza que quer excluir esta mensagem? Isso não pode ser desfeito.
          {messagePreview(deleting) ? <Text style={styles.preview}>{`\n\n${messagePreview(deleting)}`}</Text> : null}
        </ConfirmSheet>
      ) : null}
      {reporting ? (
        <ReportSheet
          target={{
            kind: 'message',
            messageId: reporting.id,
            authorId: reporting.author_id,
            authorName: reporting.author?.display_name ?? reporting.author?.username ?? 'Usuário',
            preview: messagePreview(reporting) ?? reporting.content,
            serverId
          }}
          onClose={actions.closeReport}
        />
      ) : null}
    </>
  )
}

const styles = StyleSheet.create({
  preview: { color: colors.textMuted, fontSize: fontSize.sm, fontStyle: 'italic' }
})
