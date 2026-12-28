import { useMemo, useRef, useState } from 'react'
import { ActivityIndicator, FlatList, StyleSheet, useWindowDimensions, View } from 'react-native'
import { colors, MAX_CONTENT_WIDTH, spacing } from '../../../shared/theme/tokens'
import { Button } from '../../../shared/ui/Button'
import { IconButton } from '../../../shared/ui/IconButton'
import { RulesGate } from '../../boasvindas/components/RulesGate'
import { ChannelHeader } from '../../chat/components/ChannelHeader'
import { useActiveRoom } from '../../chat/hooks/useActiveRoom'
import { useUnreadStore } from '../../chat/store/unreadStore'
import { useNow } from '../../disappearing/hooks/useNow'
import { useNotifySettingsStore } from '../../notifications/store/notifySettingsStore'
import { useServerNicknames } from '../../servers/hooks/useServerNicknames'
import { has, Perm } from '../../servers/lib/permissions'
import { useRoomAccess } from '../../topics/hooks/useRoomAccess'
import type { ForumSort, ForumTag, Post } from '../api/forum'
import { useForumPosts } from '../hooks/useForumPosts'
import { useForumSettings } from '../hooks/useForumSettings'
import { gridColumns, postRows } from '../lib/postGrid'
import { useForumLayoutStore } from '../store/forumLayoutStore'
import { ForumEmpty } from './ForumEmpty'
import { ForumFilters } from './ForumFilters'
import { ForumGuidelines } from './ForumGuidelines'
import { ForumSettingsSheet } from './ForumSettingsSheet'
import { PostCard } from './PostCard'

const NO_TAGS: ForumTag[] = []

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
  const { settings, loaded, reload: reloadSettings } = useForumSettings(channelId)
  const nicknames = useServerNicknames(serverId)
  const layout = useForumLayoutStore((s) => s.layout)
  const columns = gridColumns(layout, useWindowDimensions().width)
  const [adjusting, setAdjusting] = useState(false)
  const [chosenSort, setSort] = useState<ForumSort | null>(null)
  const [chosenTag, setTag] = useState<string | undefined>()
  const [q, setSearch] = useState('')
  // A ordem padrão vem dos ajustes: espera por eles para não buscar a lista duas vezes.
  const sort = chosenSort ?? settings?.default_sort ?? (loaded ? 'activity' : null)
  const tags = settings?.tags ?? NO_TAGS
  // Etiqueta apagada no desktop com o filtro ligado: não há mais como desmarcar, então o filtro cai.
  const tagId = tags.some((t) => t.id === chosenTag) ? chosenTag : undefined
  const list = useRef<FlatList<Post[]>>(null)
  const { pinned, posts, status, loadingMore, loadMore, retry, missed, refresh } = useForumPosts(channelId, sort, tagId, q)
  const rows = useMemo(() => postRows([...pinned, ...posts], columns), [pinned, posts, columns])
  const unread = useUnreadStore((s) => s.byChannel)
  const now = useNow(30_000)
  const title = channel?.name ?? name
  // Sem as permissões ainda, mostra: o servidor é quem decide.
  const canPost = perms === null || has(perms, Perm.SEND_MESSAGES)
  const canManage = perms !== null && has(perms, Perm.MANAGE_CHANNELS)
  const order = sort ?? 'activity'

  return (
    <View style={styles.screen}>
      <ChannelHeader
        name={title}
        prefix=""
        onBack={onBack}
        extra={<HeaderTools onSettings={canManage ? () => setAdjusting(true) : undefined} onNotifications={serverId ? () => useNotifySettingsStore.getState().openModal({ serverId, channelId, name: title, kind: 'forum' }) : undefined} />}
      />
      {missed ? (
        <View style={styles.news}>
          <Button
            title="Atividade nova"
            label="Atividade nova: atualizar a lista"
            variant="secondary"
            onPress={() => {
              list.current?.scrollToOffset({ offset: 0, animated: false })
              refresh()
            }}
          />
        </View>
      ) : null}
      <FlatList
        ref={list}
        data={rows}
        keyExtractor={(row) => row[0].id}
        renderItem={({ item: row }) => (
          <View style={styles.row}>
            {row.map((post) => (
              <PostCard key={post.id} post={post} tags={tags} layout={layout} sort={order} unread={unread[post.id] ?? 0} nickname={nicknames[post.owner_id]} now={now} onPress={() => onOpenPost(post)} />
            ))}
            {/* A última linha guarda o lugar do cartão que falta: o que sobrou não estica. */}
            {Array.from({ length: columns - row.length }, (_, i) => (
              <View key={i} style={styles.gap} />
            ))}
          </View>
        )}
        ListHeaderComponent={
          <View style={styles.top}>
            <ForumFilters sort={order} onSort={setSort} tags={tags} tagId={tagId} onTag={setTag} onSearch={setSearch} />
            <ForumGuidelines text={settings?.guidelines ?? ''} />
          </View>
        }
        ListEmptyComponent={<ForumEmpty status={status} filtered={Boolean(tagId || q)} canPost={canPost} onRetry={retry} />}
        ListFooterComponent={loadingMore ? <ActivityIndicator color={colors.textMuted} /> : undefined}
        onEndReached={loadMore}
        onEndReachedThreshold={0.5}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={styles.list}
      />
      <RulesGate serverId={serverId}>
        {canPost ? (
          <View style={styles.footer}>
            <Button title="Novo post" onPress={onNewPost} />
          </View>
        ) : null}
      </RulesGate>
      {adjusting ? <ForumSettingsSheet channelId={channelId} name={title} serverId={serverId} onSaved={reloadSettings} onClose={() => setAdjusting(false)} /> : null}
    </View>
  )
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bgPrimary },
  list: { width: '100%', maxWidth: MAX_CONTENT_WIDTH, alignSelf: 'center', gap: spacing.sm, paddingHorizontal: spacing.md, paddingBottom: spacing.lg },
  news: { alignItems: 'center', paddingVertical: spacing.sm },
  footer: { padding: spacing.md, borderTopWidth: 1, borderTopColor: colors.borderSubtle },
  top: { gap: spacing.sm },
  row: { flexDirection: 'row', gap: spacing.sm },
  gap: { flex: 1 }
})
