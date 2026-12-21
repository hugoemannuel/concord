import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import Modal from '../../../shared/ui/Modal'
import Avatar from '../../../shared/ui/Avatar'
import StyledName from '../../profile/components/StyledName'
import { useFriendNicknames } from '../../personalNotes/hooks/useFriendNames'
import { useFriendStore } from '../store/friendStore'
import { useChatStore } from '../../chat/store/chatStore'
import { useAuthStore } from '../../auth/store/authStore'
import { useServerStore } from '../../servers/store/serverStore'
import { listChannels, type Channel } from '../../servers/api/channels'
import { useNow } from '../../../shared/hooks/useNow'
import { useTopicStore } from '../../topics/store/topicStore'
import { filterSwitcherItems, type SwitcherItem } from '../lib/quickSwitcher'
import { switcherItems } from '../lib/quickSwitcherItems'

const MAX_RESULTS = 50

/**
 * "Encontre ou comece uma conversa" (Ctrl+K): amigos, DMs, servidores, canais de
 * texto, fóruns e tópicos. Prefixos: @ pessoas, * servidores, # canais.
 */
function QuickSwitcherModal({
  open,
  onClose
}: {
  open: boolean
  onClose: () => void
}): React.JSX.Element {
  const navigate = useNavigate()
  const meId = useAuthStore((s) => s.user?.id)
  const friends = useFriendStore((s) => s.friends)
  const conversations = useChatStore((s) => s.conversations)
  const servers = useServerStore((s) => s.servers)
  const nicknames = useFriendNicknames()
  const topics = useTopicStore((s) => s.byId)
  const now = useNow()
  const [channelsByServer, setChannelsByServer] = useState<Record<string, Channel[]>>({})
  const [query, setQuery] = useState('')
  const [index, setIndex] = useState(0)

  // Canais de todos os servidores (o store só guarda os do servidor aberto).
  useEffect(() => {
    let cancelled = false
    Promise.all(
      servers.map((s) =>
        listChannels(s.id)
          .then((list) => [s.id, Array.isArray(list) ? list : []] as const)
          .catch(() => [s.id, [] as Channel[]] as const)
      )
    ).then((entries) => {
      if (!cancelled) setChannelsByServer(Object.fromEntries(entries))
    })
    return () => {
      cancelled = true
    }
  }, [servers])

  const items = useMemo(() => {
    const all = switcherItems({ conversations, friends, servers, channelsByServer, topics, meId, now, nicknames })
    return filterSwitcherItems(all, query).slice(0, MAX_RESULTS)
  }, [conversations, friends, servers, channelsByServer, topics, meId, now, nicknames, query])

  const go = (item: SwitcherItem | undefined): void => {
    if (!item) return
    navigate(item.route)
    onClose()
  }

  return (
    <Modal open={open} title="Encontre ou comece uma conversa" onClose={onClose}>
      <input
        autoFocus
        value={query}
        onChange={(e) => {
          setQuery(e.target.value)
          setIndex(0)
        }}
        onKeyDown={(e) => {
          if (e.key === 'ArrowDown') {
            e.preventDefault()
            setIndex((i) => Math.min(i + 1, items.length - 1))
          } else if (e.key === 'ArrowUp') {
            e.preventDefault()
            setIndex((i) => Math.max(i - 1, 0))
          } else if (e.key === 'Enter') {
            go(items[index])
          } else if (e.key === 'Escape') {
            onClose()
          }
        }}
        placeholder="Para onde você quer ir?"
        className="w-full rounded-md border border-black/40 bg-floating px-3 py-2.5 text-base text-strong outline-none placeholder:text-gray-500 focus:border-brand"
      />
      <div className="mt-3 max-h-80 overflow-y-auto">
        {items.length === 0 && (
          <p className="py-6 text-center text-sm text-gray-500">Nada encontrado.</p>
        )}
        {items.map((item, i) => (
          <button
            key={item.key}
            type="button"
            onMouseEnter={() => setIndex(i)}
            onClick={() => go(item)}
            className={`flex w-full cursor-pointer items-center gap-3 rounded-md px-2 py-1.5 text-left ${
              i === index ? 'bg-fg/10' : ''
            }`}
          >
            {item.avatar ? (
              <Avatar
                userId={item.avatar.userId}
                name={item.label}
                avatarUrl={item.avatar.url}
                decorationUrl={item.avatar.decorationUrl}
                size={24}
              />
            ) : item.iconUrl ? (
              <img src={item.iconUrl} alt="" className="h-6 w-6 rounded-full object-cover" />
            ) : (
              <span className="flex h-6 w-6 items-center justify-center rounded-full bg-brand text-[11px] font-bold text-white">
                {item.label.replace(/^#/, '').slice(0, 1).toUpperCase()}
              </span>
            )}
            <span className="truncate text-sm text-strong">
              {item.kind === 'person' ? (
                <StyledName name={item.label} userId={item.avatar?.userId} style={item.nameStyle} />
              ) : (
                item.label
              )}
            </span>
            <span className="truncate text-xs text-gray-500">{item.hint}</span>
          </button>
        ))}
      </div>
      <p className="mt-3 border-t border-subtle pt-2 text-xs text-gray-500">
        Dica: use <b>@</b> para pessoas, <b>*</b> para servidores e <b>#</b> para canais.
      </p>
    </Modal>
  )
}

export default QuickSwitcherModal
