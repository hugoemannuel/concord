import { useState } from 'react'
import { StyleSheet, View } from 'react-native'
import { colors, spacing } from '../../../shared/theme/tokens'
import { Button } from '../../../shared/ui/Button'
import { IconButton } from '../../../shared/ui/IconButton'
import { SwipeAction } from '../../../shared/ui/SwipeAction'
import { RulesGate } from '../../boasvindas/components/RulesGate'
import { ChannelHeader } from '../../chat/components/ChannelHeader'
import { useActiveRoom } from '../../chat/hooks/useActiveRoom'
import { useNotifySettingsStore } from '../../notifications/store/notifySettingsStore'
import { has, Perm } from '../../servers/lib/permissions'
import { useRoomAccess } from '../../topics/hooks/useRoomAccess'
import type { Post } from '../api/forum'
import { useForumFilter } from '../hooks/useForumFilter'
import { useForumSettings } from '../hooks/useForumSettings'
import { ForumPostList } from './ForumPostList'
import { ForumSettingsSheet } from './ForumSettingsSheet'

/** Os botões do topo: os ajustes (quem gerencia o canal) e as notificações do fórum. */
function HeaderTools({ onSettings, onNotifications }: { onSettings: (() => void) | undefined; onNotifications: (() => void) | undefined }) {
  return (
    <>
      {onSettings ? <IconButton icon="settings-outline" label="Ajustes do fórum" onPress={onSettings} /> : null}
      {onNotifications ? <IconButton icon="notifications-outline" label="Notificações" onPress={onNotifications} /> : null}
    </>
  )
}

interface ForumScreenProps {
  channelId: string
  name: string
  serverId?: string
  onOpenPost: (post: Post) => void
  onNewPost: () => void
  onBack: () => void
}

/** O canal de fórum: a lista de posts (não é um chat), com busca, ordem, etiquetas e o botão de criar. */
export function ForumScreen({ channelId, name, serverId, onOpenPost, onNewPost, onBack }: ForumScreenProps) {
  useActiveRoom('channel', channelId, serverId)
  const { channel, perms } = useRoomAccess(serverId, channelId)
  const { settings, loaded, reload } = useForumSettings(channelId)
  const filter = useForumFilter(settings, loaded)
  const [adjusting, setAdjusting] = useState(false)
  const title = channel?.name ?? name
  // Sem as permissões ainda, mostra: o servidor é quem decide.
  const canPost = perms === null || has(perms, Perm.SEND_MESSAGES)
  const canManage = perms !== null && has(perms, Perm.MANAGE_CHANNELS)
  const notifications = serverId ? () => useNotifySettingsStore.getState().openModal({ serverId, channelId, name: title, kind: 'forum' }) : undefined

  return (
    <View style={styles.screen}>
      <ChannelHeader name={title} prefix="" onBack={onBack} extra={<HeaderTools onSettings={canManage ? () => setAdjusting(true) : undefined} onNotifications={notifications} />} />
      <SwipeAction direction="right" icon="arrow-back" onTrigger={onBack} testID="forum-voltar" style={styles.list}>
        <ForumPostList channelId={channelId} serverId={serverId} filter={filter} guidelines={settings?.guidelines ?? ''} canPost={canPost} onOpenPost={onOpenPost} />
      </SwipeAction>
      <RulesGate serverId={serverId}>
        {canPost ? (
          <View style={styles.footer}>
            <Button title="Novo post" onPress={onNewPost} />
          </View>
        ) : null}
      </RulesGate>
      {adjusting ? <ForumSettingsSheet channelId={channelId} name={title} serverId={serverId} onSaved={reload} onClose={() => setAdjusting(false)} /> : null}
    </View>
  )
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bgPrimary },
  list: { flex: 1 },
  footer: { padding: spacing.md, borderTopWidth: 1, borderTopColor: colors.borderSubtle }
})
