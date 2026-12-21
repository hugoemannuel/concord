import { useRef, useState, type ReactNode } from 'react'
import { ActivityIndicator, FlatList, StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, MAX_CONTENT_WIDTH, spacing } from '../../../shared/theme/tokens'
import { Banner } from '../../../shared/ui/Banner'
import { Button } from '../../../shared/ui/Button'
import { IconButton } from '../../../shared/ui/IconButton'
import { ModalSheet } from '../../../shared/ui/ModalSheet'
import { RulesGate } from '../../boasvindas/components/RulesGate'
import { ChannelHeader } from '../../chat/components/ChannelHeader'
import { useActiveRoom } from '../../chat/hooks/useActiveRoom'
import { useUnreadStore } from '../../chat/store/unreadStore'
import { useNow } from '../../disappearing/hooks/useNow'
import { useNotifySettingsStore } from '../../notifications/store/notifySettingsStore'
import { has, Perm } from '../../servers/lib/permissions'
import { useRoomAccess } from '../../topics/hooks/useRoomAccess'
import type { ForumSort, ForumTag, Post } from '../api/forum'
import { useForumPosts } from '../hooks/useForumPosts'
import { useForumSettings } from '../hooks/useForumSettings'
import { ForumFilters } from './ForumFilters'
import { PostRow } from './PostRow'

const NO_TAGS: ForumTag[] = []

/** Sem posts na tela: carregando, erro ou vazio (com e sem filtro). */
function EmptyState({ status, filtered, retry }: { status: string; filtered: boolean; retry: () => void }) {
  if (status === 'loading') return <ActivityIndicator accessibilityLabel="Carregando posts" color={colors.textMuted} />
  if (status === 'error') {
    return (
      <View style={styles.empty}>
        <Banner message="Não foi possível carregar os posts." />
        <Button title="Tentar de novo" variant="secondary" onPress={retry} />
      </View>
    )
  }
  return (
    <View style={styles.empty}>
      <Text style={styles.emptyTitle}>{filtered ? 'Nenhum post encontrado' : 'Nenhum post ainda'}</Text>
      <Text style={styles.emptyText}>{filtered ? 'Tente outro título ou tire o filtro.' : 'Crie o primeiro post deste fórum.'}</Text>
    </View>
  )
}

function GuidelinesSheet({ text, onClose }: { text: string; onClose: () => void }) {
  return (
    <ModalSheet title="Diretrizes do fórum" onClose={onClose}>
      <Text style={styles.guidelines}>{text}</Text>
    </ModalSheet>
  )
}

/** Os botões do topo: as diretrizes (se há) e as notificações do fórum. */
function HeaderTools({ guidelines, onNotifications }: { guidelines: string | undefined; onNotifications: (() => void) | undefined }): ReactNode {
  const [reading, setReading] = useState(false)
  return (
    <>
      {guidelines ? <IconButton icon="information-circle-outline" label="Diretrizes do fórum" onPress={() => setReading(true)} /> : null}
      {onNotifications ? <IconButton icon="notifications-outline" label="Notificações" onPress={onNotifications} /> : null}
      {reading && guidelines ? <GuidelinesSheet text={guidelines} onClose={() => setReading(false)} /> : null}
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
  const { settings, loaded } = useForumSettings(channelId)
  const [chosenSort, setSort] = useState<ForumSort | null>(null)
  const [chosenTag, setTag] = useState<string | undefined>()
  const [q, setSearch] = useState('')
  // A ordem padrão vem dos ajustes: espera por eles para não buscar a lista duas vezes.
  const sort = chosenSort ?? settings?.default_sort ?? (loaded ? 'activity' : null)
  const tags = settings?.tags ?? NO_TAGS
  // Etiqueta apagada no desktop com o filtro ligado: não há mais como desmarcar, então o filtro cai.
  const tagId = tags.some((t) => t.id === chosenTag) ? chosenTag : undefined
  const list = useRef<FlatList<Post>>(null)
  const { pinned, posts, status, loadingMore, loadMore, retry, missed, refresh } = useForumPosts(channelId, sort, tagId, q)
  const unread = useUnreadStore((s) => s.byChannel)
  const now = useNow(30_000)
  const title = channel?.name ?? name
  // Sem as permissões ainda, mostra: o servidor é quem decide.
  const canPost = perms === null || has(perms, Perm.SEND_MESSAGES)

  return (
    <View style={styles.screen}>
      <ChannelHeader
        name={title}
        prefix=""
        onBack={onBack}
        extra={<HeaderTools guidelines={settings?.guidelines} onNotifications={serverId ? () => useNotifySettingsStore.getState().openModal({ serverId, channelId, name: title, kind: 'forum' }) : undefined} />}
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
        data={[...pinned, ...posts]}
        keyExtractor={(post) => post.id}
        renderItem={({ item }) => <PostRow post={item} tags={tags} unread={(unread[item.id] ?? 0) > 0} now={now} onPress={() => onOpenPost(item)} />}
        ListHeaderComponent={<ForumFilters sort={sort ?? 'activity'} onSort={setSort} tags={tags} tagId={tagId} onTag={setTag} onSearch={setSearch} />}
        ListEmptyComponent={<EmptyState status={status} filtered={Boolean(tagId || q)} retry={retry} />}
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
    </View>
  )
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bgPrimary },
  list: { width: '100%', maxWidth: MAX_CONTENT_WIDTH, alignSelf: 'center', gap: spacing.sm, paddingHorizontal: spacing.md, paddingBottom: spacing.lg },
  news: { alignItems: 'center', paddingVertical: spacing.sm },
  footer: { padding: spacing.md, borderTopWidth: 1, borderTopColor: colors.borderSubtle },
  empty: { alignItems: 'center', gap: spacing.sm, padding: spacing.xl },
  emptyTitle: { color: colors.textStrong, fontSize: fontSize.md, fontWeight: '700' },
  emptyText: { color: colors.textMuted, fontSize: fontSize.sm, textAlign: 'center' },
  guidelines: { color: colors.textNormal, fontSize: fontSize.md, lineHeight: 22 }
})
