import { Ionicons } from '@expo/vector-icons'
import { Image, Pressable, StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, radius, spacing } from '../../../shared/theme/tokens'
import { Avatar } from '../../../shared/ui/Avatar'
import { UnreadDot } from '../../chat/components/UnreadBadge'
import { useMediaSrc } from '../../chat/hooks/useMediaSrc'
import { messagePreview } from '../../chat/lib/messagePreview'
import { activityLabel } from '../../topics/lib/topicTexts'
import type { ForumTag, Post } from '../api/forum'
import { repliesLabel } from '../lib/forumPosts'
import { TagBadge } from './TagChip'

function Thumb({ attachmentId }: { attachmentId: string }) {
  const { src, onError, failed } = useMediaSrc(attachmentId, true)
  if (failed) return null
  return <View style={styles.thumb}>{src ? <Image testID="post-imagem" source={{ uri: src }} style={styles.fill} resizeMode="cover" onError={onError} /> : null}</View>
}

function Tags({ post, tags }: { post: Post; tags: ForumTag[] }) {
  const shown = tags.filter((t) => post.tag_ids.includes(t.id))
  if (shown.length === 0) return null
  return (
    <View style={styles.tags}>
      {shown.map((tag) => (
        <TagBadge key={tag.id} tag={tag} />
      ))}
    </View>
  )
}

/** Título com o que o post tem de diferente: fixado no topo, fechado pela moderação, mensagem não lida. */
function Title({ post, unread }: { post: Post; unread: boolean }) {
  return (
    <View style={styles.head}>
      {post.pinned ? <Ionicons name="pin" size={14} color={colors.textBrand} accessibilityLabel="Fixado" /> : null}
      {post.locked ? <Ionicons name="lock-closed-outline" size={14} color={colors.textMuted} accessibilityLabel="Fechado" /> : null}
      <Text style={styles.title} numberOfLines={2}>
        {post.name}
      </Text>
      {unread ? <UnreadDot /> : null}
    </View>
  )
}

interface PostRowProps {
  post: Post
  tags: ForumTag[]
  unread: boolean
  now: number
  onPress: () => void
}

/** Um post na lista do fórum: título, autor, começo da mensagem, primeira imagem, etiquetas, respostas e atividade. */
export function PostRow({ post, tags, unread, now, onPress }: PostRowProps) {
  const author = post.author?.display_name || post.author?.username || 'Usuário'
  const preview = messagePreview({ content: post.preview })
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={`${post.pinned ? 'Post fixado' : 'Post'} ${post.name}, de ${author}`} onPress={onPress} style={({ pressed }) => [styles.card, pressed && styles.pressed]}>
      <View style={styles.main}>
        <Tags post={post} tags={tags} />
        <Title post={post} unread={unread} />
        <View style={styles.meta}>
          <Avatar name={author} uri={post.author?.avatar_url} size={18} />
          <Text style={styles.author} numberOfLines={1}>
            {author}
          </Text>
        </View>
        {preview ? (
          <Text style={styles.preview} numberOfLines={2}>
            {preview}
          </Text>
        ) : null}
        <Text style={styles.detail}>{`${repliesLabel(post.message_count)} · ${activityLabel(post.last_activity_at, now)}`}</Text>
      </View>
      {post.image ? <Thumb attachmentId={post.image.id} /> : null}
    </Pressable>
  )
}

const styles = StyleSheet.create({
  card: { flexDirection: 'row', gap: spacing.md, padding: spacing.md, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.borderSubtle, backgroundColor: colors.bgSurface },
  pressed: { backgroundColor: colors.bgAccent },
  main: { flex: 1, minWidth: 0, gap: 6 },
  tags: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs },
  head: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  title: { flexShrink: 1, color: colors.textStrong, fontSize: fontSize.md, fontWeight: '700' },
  meta: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  author: { flexShrink: 1, color: colors.textSecondary, fontSize: fontSize.sm, fontWeight: '600' },
  preview: { color: colors.textMuted, fontSize: fontSize.sm },
  detail: { color: colors.textFaint, fontSize: fontSize.xs },
  thumb: { width: 72, height: 72, borderRadius: radius.md, overflow: 'hidden', backgroundColor: colors.bgInput },
  fill: { width: '100%', height: '100%' }
})
