import { useNavigate, useParams } from 'react-router-dom'
import Button from '../../../shared/ui/Button'
import { ForumIcon, RefreshIcon } from '../../../shared/ui/icons'
import Spinner from '../../../shared/ui/Spinner'
import { PinnedListSkeleton } from '../../../shared/ui/skeleton/layouts'
import { useInfiniteSentinel } from '../../auditlog/hooks/useInfiniteSentinel'
import { topicPath } from '../../topics/lib/topicRoute'
import type { ForumSettings, Post, PostFilter } from '../api/forum'
import { useForumLayoutStore } from '../store/forumLayoutStore'
import { useForumPostsStore } from '../store/forumPostsStore'
import PostCard from './PostCard'

const LAYOUTS = {
  list: 'flex flex-col gap-2',
  gallery: 'grid grid-cols-[repeat(auto-fill,minmax(min(16rem,100%),1fr))] gap-3'
}

function EmptyForum({ filtered, canPost }: { filtered: boolean; canPost: boolean }): React.JSX.Element {
  const title = filtered ? 'Nenhum post encontrado.' : 'Nenhum post ainda.'
  const invite = canPost ? 'Crie o primeiro e puxe o assunto.' : 'Quando alguém publicar, aparece aqui.'
  return (
    <div className="flex flex-col items-center px-4 py-12 text-center">
      <span className="mb-3 flex size-12 items-center justify-center rounded-full bg-fg/5 text-muted">
        <ForumIcon size={24} />
      </span>
      <p className="text-ds-md font-medium text-normal">{title}</p>
      <p className="mt-1 text-ds-sm text-muted">
        {filtered ? 'Tente outro título ou tire a etiqueta do filtro.' : invite}
      </p>
    </div>
  )
}

function LoadFailed(): React.JSX.Element {
  return (
    <div role="alert" className="flex flex-col items-center gap-3 py-8 text-center">
      <p className="text-ds-sm text-secondary">Não foi possível carregar os posts.</p>
      <Button size="sm" variant="secondary" onClick={() => void useForumPostsStore.getState().retry()}>
        Tentar de novo
      </Button>
    </div>
  )
}

/** Um post que ficou fora do que está carregado teve resposta: atualizar o traz para o topo. */
function NewActivity(): React.JSX.Element | null {
  const some = useForumPostsStore((s) => s.missed.length > 0)
  const loading = useForumPostsStore((s) => s.loading)
  if (!some) return null
  return (
    <Button
      size="sm"
      variant="secondary"
      icon={RefreshIcon}
      loading={loading}
      aria-label="Atividade nova: atualizar a lista"
      className="sticky top-2 z-10 self-center rounded-full bg-floating shadow-lg pointer-coarse:min-h-10"
      onClick={(e) => {
        e.currentTarget.closest('[data-forum-scroll]')?.scrollTo({ top: 0 })
        void useForumPostsStore.getState().refresh()
      }}
    >
      Atividade nova
    </Button>
  )
}

function PostGroup({
  label,
  posts,
  settings,
  filter
}: {
  label: string
  posts: Post[]
  settings: ForumSettings | undefined
  filter: PostFilter
}): React.JSX.Element | null {
  const layout = useForumLayoutStore((s) => s.layout)
  const { topicId } = useParams<{ topicId: string }>()
  const navigate = useNavigate()
  if (posts.length === 0) return null
  return (
    <ul aria-label={label} className={LAYOUTS[layout]}>
      {posts.map((post) => (
        <li key={post.id} className="min-w-0">
          <PostCard
            post={post}
            settings={settings}
            layout={layout}
            sort={filter.sort}
            active={post.id === topicId}
            onOpen={() => navigate(topicPath(post))}
          />
        </li>
      ))}
    </ul>
  )
}

/** A lista de posts: fixados no topo, os outros e mais páginas ao rolar. */
function ForumPosts({
  settings,
  filter,
  canPost
}: {
  settings: ForumSettings | undefined
  filter: PostFilter
  canPost: boolean
}): React.JSX.Element {
  const list = useForumPostsStore((s) => s.list)
  const loading = useForumPostsStore((s) => s.loading)
  const failed = useForumPostsStore((s) => s.failed)
  const opened = useForumPostsStore((s) => s.channelId !== null)
  const total = list.pinned.length + list.posts.length
  const more = list.cursor !== undefined
  const sentinel = useInfiniteSentinel(
    more && !loading && !failed,
    total,
    () => void useForumPostsStore.getState().loadMore()
  )

  if (total === 0 && failed) return <LoadFailed />
  if (total === 0 && (loading || !opened)) return <PinnedListSkeleton count={4} />
  if (total === 0) return <EmptyForum filtered={Boolean(filter.tag || filter.query)} canPost={canPost} />
  return (
    <div className="flex flex-col gap-4">
      <NewActivity />
      <PostGroup label="Posts fixados" posts={list.pinned} settings={settings} filter={filter} />
      <PostGroup label="Posts" posts={list.posts} settings={settings} filter={filter} />
      {failed && <LoadFailed />}
      {more && !failed && (
        <div ref={sentinel} className="flex h-10 items-center justify-center text-muted">
          {loading && <Spinner />}
        </div>
      )}
    </div>
  )
}

export default ForumPosts
