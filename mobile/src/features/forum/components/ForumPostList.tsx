import { useMemo, useRef } from 'react'
import { ActivityIndicator, FlatList, StyleSheet, useWindowDimensions, View } from 'react-native'
import { usePullToRefresh } from '../../../shared/hooks/usePullToRefresh'
import { colors, MAX_CONTENT_WIDTH, spacing } from '../../../shared/theme/tokens'
import { Button } from '../../../shared/ui/Button'
import { useUnreadStore } from '../../chat/store/unreadStore'
import { useNow } from '../../disappearing/hooks/useNow'
import { useServerNicknames } from '../../servers/hooks/useServerNicknames'
import type { Post } from '../api/forum'
import type { ForumFilter } from '../hooks/useForumFilter'
import { useForumPosts } from '../hooks/useForumPosts'
import { gridColumns, postRows } from '../lib/postGrid'
import { useForumLayoutStore } from '../store/forumLayoutStore'
import { ForumEmpty } from './ForumEmpty'
import { ForumFilters } from './ForumFilters'
import { ForumGuidelines } from './ForumGuidelines'
import { PostCard } from './PostCard'

interface ForumPostListProps {
  channelId: string
  serverId: string | undefined
  filter: ForumFilter
  guidelines: string
  canPost: boolean
  onOpenPost: (post: Post) => void
}

/** Os posts, em lista ou galeria, com os filtros e as diretrizes rolando junto. */
export function ForumPostList({ channelId, serverId, filter, guidelines, canPost, onOpenPost }: ForumPostListProps) {
  const { sort, tags, tagId, q } = filter
  const { pinned, posts, status, loadingMore, loadMore, retry, missed, refresh } = useForumPosts(channelId, sort, tagId, q)
  const refreshControl = usePullToRefresh(async () => {
    if (!(await refresh())) throw new Error('fórum')
  })
  const list = useRef<FlatList<Post[]>>(null)
  const layout = useForumLayoutStore((s) => s.layout)
  const columns = gridColumns(layout, useWindowDimensions().width)
  const rows = useMemo(() => postRows([...pinned, ...posts], columns), [pinned, posts, columns])
  const unread = useUnreadStore((s) => s.byChannel)
  const nicknames = useServerNicknames(serverId)
  const now = useNow(30_000)
  const order = sort ?? 'activity'
  const showNews = (): void => {
    list.current?.scrollToOffset({ offset: 0, animated: false })
    void refresh()
  }

  return (
    <>
      {missed ? (
        <View style={styles.news}>
          <Button title="Atividade nova" label="Atividade nova: atualizar a lista" variant="secondary" onPress={showNews} />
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
            <ForumFilters sort={order} onSort={filter.setSort} tags={tags} tagId={tagId} onTag={filter.setTag} onSearch={filter.setSearch} />
            <ForumGuidelines text={guidelines} />
          </View>
        }
        ListEmptyComponent={<ForumEmpty status={status} filtered={Boolean(tagId || q)} canPost={canPost} onRetry={retry} />}
        ListFooterComponent={loadingMore ? <ActivityIndicator color={colors.textMuted} /> : undefined}
        onEndReached={loadMore}
        onEndReachedThreshold={0.5}
        testID="posts"
        refreshControl={refreshControl}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        contentContainerStyle={styles.list}
      />
    </>
  )
}

const styles = StyleSheet.create({
  list: { width: '100%', maxWidth: MAX_CONTENT_WIDTH, alignSelf: 'center', gap: spacing.sm, paddingHorizontal: spacing.md, paddingBottom: spacing.lg },
  news: { alignItems: 'center', paddingVertical: spacing.sm },
  top: { gap: spacing.sm },
  row: { flexDirection: 'row', gap: spacing.sm },
  gap: { flex: 1 }
})
