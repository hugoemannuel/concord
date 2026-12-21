import { ChatBubbleIcon, LockIcon, PinIcon } from '../../../shared/ui/icons'
import Avatar from '../../../shared/ui/Avatar'
import { useNow } from '../../../shared/hooks/useNow'
import { activityElapsed } from '../../activity/lib/presenceActivity'
import type { Attachment } from '../../chat/api/messages'
import { useMediaSrc } from '../../chat/hooks/useMediaSrc'
import { stripMarkdown } from '../../chat/lib/markdown/stripMarkdown'
import { useUserLook } from '../../profile/store/profileStore'
import { useServerNickname } from '../../servers/hooks/useServerNames'
import { serverDisplayName } from '../../servers/lib/serverNames'
import { useTopicUnread } from '../../topics/hooks/useTopicUnread'
import type { ForumSettings, Post, PostSort } from '../api/forum'
import { replyLabel, tagsOf } from '../lib/forumRules'
import { replyCount } from '../lib/postList'
import type { ForumLayout } from '../store/forumLayoutStore'
import { TagChip } from './TagChip'

function PostImage({ image, className }: { image: Attachment; className: string }): React.JSX.Element | null {
  const { src, onError, failed } = useMediaSrc(image.id, true)
  if (failed) return null
  return (
    <span className={`block shrink-0 overflow-hidden rounded-lg bg-fg/5 ${className}`}>
      {src && <img src={src} alt="" onError={onError} className="size-full object-cover" />}
    </span>
  )
}

function PostTitle({ post }: { post: Post }): React.JSX.Element {
  return (
    <span className="flex min-w-0 items-center gap-1.5">
      {post.pinned && <PinIcon size={16} className="shrink-0 text-warning" />}
      {post.locked && <LockIcon size={16} className="shrink-0 text-muted" />}
      <span className="line-clamp-2 min-w-0 break-words text-ds-md font-semibold text-strong">
        {post.pinned && <span className="sr-only">Fixado: </span>}
        {post.locked && <span className="sr-only">Fechado: </span>}
        {post.name}
      </span>
    </span>
  )
}

/** Autor e começo da mensagem. */
function PostPreview({ post }: { post: Post }): React.JSX.Element {
  const nickname = useServerNickname(post.server_id, post.owner_id)
  const name = serverDisplayName({ nickname }, post.author, 'Usuário removido')
  const look = useUserLook(post.owner_id, { name, avatarUrl: post.author?.avatar_url })
  const text = stripMarkdown(post.preview).replace(/\s+/g, ' ').trim()
  return (
    <span className="flex min-w-0 items-start gap-2">
      <Avatar userId={post.owner_id} name={name} avatarUrl={look.avatarUrl} size={20} />
      <span className="line-clamp-2 min-w-0 break-words text-ds-sm text-secondary">
        <span className="font-medium text-normal">{name}</span>
        {text && `: ${text}`}
      </span>
    </span>
  )
}

function PostMeta({ post, sort }: { post: Post; sort: PostSort }): React.JSX.Element {
  const { badge } = useTopicUnread(post)
  const now = useNow()
  const when =
    sort === 'created'
      ? `criado ${activityElapsed(Date.parse(post.created_at), now)}`
      : `ativo ${activityElapsed(Date.parse(post.last_activity_at), now)}`
  return (
    <span className="flex min-w-0 items-center gap-1.5 text-ds-xs text-muted">
      <ChatBubbleIcon size={12} className="shrink-0" />
      <span className="truncate">
        {replyLabel(replyCount(post))} · {when}
      </span>
      {badge && (
        <span className="shrink-0 rounded-full bg-danger px-1.5 text-ds-xxs font-bold text-white">
          {badge.label} {badge.mention ? 'para você' : 'novas'}
        </span>
      )}
    </span>
  )
}

/** Um post na lista (imagem pequena ao lado) ou na galeria (imagem grande em cima). */
function PostCard({
  post,
  settings,
  layout,
  sort,
  active,
  onOpen
}: {
  post: Post
  settings: ForumSettings | undefined
  layout: ForumLayout
  sort: PostSort
  /** O post aberto ao lado. */
  active: boolean
  onOpen: () => void
}): React.JSX.Element {
  const tags = tagsOf(settings, post.tag_ids)
  const gallery = layout === 'gallery'
  return (
    <button
      type="button"
      data-topic={post.id}
      onClick={onOpen}
      aria-current={active ? 'true' : undefined}
      className={`focus-ring flex h-full w-full cursor-pointer gap-3 rounded-lg border bg-surface p-3 text-left transition-colors hover:border-normal ${
        gallery ? 'flex-col' : 'items-start'
      } ${active ? 'border-brand' : 'border-subtle'}`}
    >
      {gallery && post.image && <PostImage image={post.image} className="aspect-video w-full" />}
      <span className="flex min-w-0 flex-1 flex-col gap-1.5">
        {tags.length > 0 && (
          <span className="flex flex-wrap gap-1">
            {tags.map((tag) => (
              <TagChip key={tag.id} tag={tag} />
            ))}
          </span>
        )}
        <PostTitle post={post} />
        <PostPreview post={post} />
        <PostMeta post={post} sort={sort} />
      </span>
      {!gallery && post.image && <PostImage image={post.image} className="size-16 sm:size-20" />}
    </button>
  )
}

export default PostCard
