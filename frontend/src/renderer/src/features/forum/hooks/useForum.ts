import { useCallback, useEffect, useMemo, useState } from 'react'
import { useConnectionStore } from '../../../shared/store/connectionStore'
import { useChatStore } from '../../chat/store/chatStore'
import { withRoomRead } from '../../chat/lib/roomRead'
import type { ForumSettings, PostFilter, PostSort } from '../api/forum'
import { useForumPostsStore } from '../store/forumPostsStore'
import { useForumSettingsStore } from '../store/forumSettingsStore'

const SEARCH_WAIT_MS = 350

/** O valor depois que a pessoa para de digitar. */
function useSettled(value: string): string {
  const [settled, setSettled] = useState(value)
  useEffect(() => {
    const id = window.setTimeout(() => setSettled(value), SEARCH_WAIT_MS)
    return () => window.clearTimeout(id)
  }, [value])
  return settled
}

/** Fórum na tela: escuta a sala dele (atividade dos posts) e zera as não lidas. */
function useForumRoom(channelId: string): void {
  useEffect(() => {
    const room = `channel:${channelId}`
    const { subscribeRoom, unsubscribeRoom } = useChatStore.getState()
    subscribeRoom(room)
    useChatStore.setState((state) => withRoomRead(state, room))
    return () => unsubscribeRoom(room)
  }, [channelId])
}

export interface ForumControls {
  settings: ForumSettings | undefined
  filter: PostFilter
  /** O texto da busca como está no campo (o filtro espera a pessoa parar). */
  search: string
  setSearch: (text: string) => void
  setSort: (sort: PostSort) => void
  setTag: (tag: string) => void
}

/**
 * Abre o fórum: ajustes, sala no WebSocket e a lista de posts com o filtro da
 * tela. A ordem começa na padrão do fórum. Relê quando a conexão volta.
 */
export function useForum(channelId: string): ForumControls {
  useForumRoom(channelId)
  const phase = useConnectionStore((s) => s.ws.phase)
  const settings = useForumSettingsStore((s) => s.byForum[channelId])
  const [settingsFailed, setSettingsFailed] = useState(false)
  const [chosenSort, setSort] = useState<PostSort | null>(null)
  const [tag, setTag] = useState('')
  const [search, setSearch] = useState('')
  const query = useSettled(search).trim()
  const sort = chosenSort ?? settings?.default_sort ?? 'activity'
  const filter = useMemo(() => ({ sort, tag, query }), [sort, tag, query])
  // A primeira página espera os ajustes, para não buscar numa ordem e trocar para outra.
  const ready = settings !== undefined || settingsFailed

  const loadSettings = useCallback(async () => {
    await useForumSettingsStore
      .getState()
      .load(channelId)
      .catch(() => setSettingsFailed(true))
  }, [channelId])
  useEffect(() => {
    if (phase === 'open') void loadSettings()
  }, [phase, loadSettings])

  useEffect(() => {
    if (ready && phase === 'open') void useForumPostsStore.getState().open(channelId, filter)
  }, [channelId, filter, ready, phase])
  useEffect(() => () => useForumPostsStore.getState().close(), [channelId])

  return { settings, filter, search, setSearch, setSort, setTag }
}
