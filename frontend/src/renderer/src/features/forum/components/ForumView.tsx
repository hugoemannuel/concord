import { useState } from 'react'
import SectionHeader from '../../../shared/ui/SectionHeader'
import RulesGateNotice from '../../boasvindas/components/RulesGateNotice'
import type { Channel } from '../../servers/api/channels'
import { useServerAccess } from '../../servers/hooks/useServerAccess'
import { Perm, has } from '../../servers/lib/permissions'
import { useForum } from '../hooks/useForum'
import { useForumSettingsStore } from '../store/forumSettingsStore'
import ForumPosts from './ForumPosts'
import ForumToolbar from './ForumToolbar'
import NewPostModal from './NewPostModal'

/** Diretrizes do canal: inteiras se curtas; longas abrem no "Ler tudo". */
function Guidelines({ text }: { text: string }): React.JSX.Element | null {
  const [open, setOpen] = useState(false)
  if (!text) return null
  const long = text.length > 180 || text.split('\n').length > 3
  return (
    <section className="rounded-lg border border-subtle bg-fg/5 p-3">
      <SectionHeader as="h2" className="mb-1">
        Diretrizes
      </SectionHeader>
      <p
        className={`whitespace-pre-wrap break-words text-ds-sm text-secondary ${long && !open ? 'line-clamp-3' : ''}`}
      >
        {text}
      </p>
      {long && (
        <button
          type="button"
          aria-expanded={open}
          onClick={() => setOpen((v) => !v)}
          className="focus-ring mt-1 min-h-8 cursor-pointer rounded text-ds-sm font-medium text-link hover:underline pointer-coarse:min-h-10"
        >
          {open ? 'Mostrar menos' : 'Ler tudo'}
        </button>
      )}
    </section>
  )
}

/** A tela do canal de fórum: a lista de posts no lugar do chat. */
function ForumView({ channel }: { channel: Channel }): React.JSX.Element {
  const controls = useForum(channel.id)
  const perms = useServerAccess().channelPerms(channel.id)
  const [writing, setWriting] = useState(false)
  const { settings, filter } = controls
  const canPost = has(perms, Perm.SEND_MESSAGES)
  return (
    <div data-forum-scroll="" className="flex min-h-0 flex-1 flex-col overflow-y-auto">
      <div className="mx-auto flex w-full max-w-5xl flex-col gap-3 p-3 sm:p-4">
        <ForumToolbar
          controls={controls}
          canPost={canPost}
          canManage={has(perms, Perm.MANAGE_CHANNELS)}
          onNewPost={() => setWriting(true)}
          onSettings={() => useForumSettingsStore.getState().edit(channel.id)}
        />
        <RulesGateNotice serverId={channel.server_id} />
        <Guidelines text={settings?.guidelines ?? ''} />
        <ForumPosts settings={settings} filter={filter} canPost={canPost} />
      </div>
      {writing && (
        <NewPostModal channel={channel} settings={settings} perms={perms} onClose={() => setWriting(false)} />
      )}
    </div>
  )
}

export default ForumView
