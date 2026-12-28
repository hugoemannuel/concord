import { Ionicons } from '@expo/vector-icons'
import { Image, Pressable, StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, radius, spacing } from '../../../shared/theme/tokens'
import { Avatar } from '../../../shared/ui/Avatar'
import { activityElapsed } from '../../activity/lib/friendActivity'
import { useMediaSrc } from '../../chat/hooks/useMediaSrc'
import { messagePreview } from '../../chat/lib/messagePreview'
import { badgeText } from '../../chat/lib/unreadCounts'
import { serverDisplayName } from '../../servers/lib/serverNames'
import type { ForumSort, ForumTag, Post } from '../api/forum'
import { repliesLabel } from '../lib/forumPosts'
import { tagsOf } from '../lib/forumTags'
import type { ForumLayout } from '../store/forumLayoutStore'
import { TagRow } from './PostTags'

function PostImage({ attachmentId, gallery }: { attachmentId: string; gallery: boolean }) {
  const { src, onError, failed } = useMediaSrc(attachmentId, true)
  if (failed) return null
  return <View style={gallery ? styles.cover : styles.thumb}>{src ? <Image testID="post-imagem" source={{ uri: src }} style={styles.fill} resizeMode="cover" onError={onError} /> : null}</View>
}

/** Título com o que o post tem de diferente: fixado no topo, fechado pela moderação. */
function Title({ post }: { post: Post }) {
  return (
    <View style={styles.head}>
      {post.pinned ? <Ionicons name="pin" size={16} color={colors.yellow} accessibilityLabel="Fixado" /> : null}
      {post.locked ? <Ionicons name="lock-closed-outline" size={16} color={colors.textMuted} accessibilityLabel="Fechado" /> : null}
      <Text style={styles.title} numberOfLines={2}>
        {post.name}
      </Text>
    </View>
  )
}

/** Respostas, quando foi (criado ou a última atividade, conforme a ordem) e quantas não li. */
function Meta({ post, sort, unread, now }: { post: Post; sort: ForumSort; unread: number; now: number }) {
  const when = sort === 'created' ? `criado ${activityElapsed(Date.parse(post.created_at), now)}` : `ativo ${activityElapsed(Date.parse(post.last_activity_at), now)}`
  return (
    <View style={styles.meta}>
      <Ionicons name="chatbubble-outline" size={12} color={colors.textMuted} />
      <Text style={styles.detail} numberOfLines={1}>{`${repliesLabel(post.message_count)} · ${when}`}</Text>
      {unread > 0 ? <Text style={styles.unread}>{`${badgeText(unread)} novas`}</Text> : null}
    </View>
  )
}

interface PostCardProps {
  post: Post
  tags: ForumTag[]
  layout: ForumLayout
  sort: ForumSort
  /** Mensagens que não li neste post. */
  unread: number
  /** Apelido do autor neste servidor. */
  nickname?: string
  now: number
  onPress: () => void
}

/** Um post na lista (imagem pequena ao lado) ou na galeria (imagem grande em cima). */
export function PostCard({ post, tags, layout, sort, unread, nickname, now, onPress }: PostCardProps) {
  const author = serverDisplayName({ nickname }, post.author, 'Usuário removido')
  const preview = messagePreview({ content: post.preview })
  const gallery = layout === 'gallery'
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={`${post.pinned ? 'Post fixado' : 'Post'} ${post.name}, de ${author}`} onPress={onPress} style={({ pressed }) => [styles.card, gallery ? styles.stacked : null, pressed && styles.pressed]}>
      {gallery && post.image ? <PostImage attachmentId={post.image.id} gallery /> : null}
      <View style={[styles.main, gallery ? null : styles.grow]}>
        <TagRow tags={tagsOf(tags, post.tag_ids)} />
        <Title post={post} />
        <View style={styles.author}>
          <Avatar name={author} uri={post.author?.avatar_url} size={20} />
          <Text style={styles.preview} numberOfLines={2}>
            <Text style={styles.name}>{author}</Text>
            {preview ? `: ${preview}` : ''}
          </Text>
        </View>
        <Meta post={post} sort={sort} unread={unread} now={now} />
      </View>
      {!gallery && post.image ? <PostImage attachmentId={post.image.id} gallery={false} /> : null}
    </Pressable>
  )
}

const styles = StyleSheet.create({
  card: { flex: 1, flexDirection: 'row', gap: spacing.md, padding: spacing.md, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.borderSubtle, backgroundColor: colors.bgSurface },
  stacked: { flexDirection: 'column' },
  pressed: { backgroundColor: colors.bgAccent },
  main: { minWidth: 0, gap: 6 },
  grow: { flex: 1 },
  head: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  title: { flexShrink: 1, color: colors.textStrong, fontSize: fontSize.md, fontWeight: '700' },
  author: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm },
  name: { color: colors.textNormal, fontWeight: '500' },
  preview: { flex: 1, color: colors.textSecondary, fontSize: fontSize.sm },
  meta: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  detail: { flexShrink: 1, color: colors.textMuted, fontSize: fontSize.xs },
  unread: { paddingHorizontal: 6, borderRadius: radius.pill, overflow: 'hidden', backgroundColor: colors.red, color: colors.white, fontSize: fontSize.xs, fontWeight: '700' },
  thumb: { width: 72, height: 72, borderRadius: radius.md, overflow: 'hidden', backgroundColor: colors.bgInput },
  cover: { width: '100%', aspectRatio: 16 / 9, borderRadius: radius.md, overflow: 'hidden', backgroundColor: colors.bgInput },
  fill: { width: '100%', height: '100%' }
})
