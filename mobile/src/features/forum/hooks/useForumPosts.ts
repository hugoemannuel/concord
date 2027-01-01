import { useCallback, useEffect, useRef, useState } from 'react'
import { onRealtimeReconnect } from '../../../shared/api/realtime'
import { onWsEvent } from '../../../shared/api/ws'
import { joinRoom } from '../../chat/lib/roomSubscriptions'
import { listPosts, type ForumSort, type PostFilter } from '../api/forum'
import { applyForumEvent, joinPages, missesPost, type ForumPosts } from '../lib/forumPosts'

type ListStatus = 'loading' | 'ready' | 'error'

const EMPTY: ForumPosts = { pinned: [], posts: [] }

/**
 * A lista de posts do fórum, em páginas, na ordem e no filtro pedidos. Post novo, resposta, fixar e apagar chegam ao
 * vivo (a contagem de respostas só vai para quem está com a sala do fórum aberta). `sort` null: espera os ajustes.
 */
export function useForumPosts(channelId: string, sort: ForumSort | null, tag: string | undefined, q: string) {
  const [page, setPage] = useState<ForumPosts>(EMPTY)
  const [cursor, setCursor] = useState<string | undefined>()
  const [status, setStatus] = useState<ListStatus>('loading')
  const [loadingMore, setLoadingMore] = useState(false)
  /** Teve atividade num post fora da parte carregada: a tela oferece reler. */
  const [missed, setMissed] = useState(false)
  const shown = useRef({ page, cursor })
  shown.current = { page, cursor }
  // Só vale a resposta do último pedido: trocar o filtro no meio descarta a anterior.
  const request = useRef(0)

  /** Lê a primeira página; `quiet` deixa na tela o que já está. Diz se deu certo. */
  const load = useCallback(
    async (quiet: boolean): Promise<boolean> => {
      if (!sort) return true
      const id = ++request.current
      if (!quiet) setStatus('loading')
      try {
        const first = await listPosts(channelId, { sort, tag, q })
        if (id !== request.current) return true
        setPage({ pinned: first.pinned ?? [], posts: first.posts })
        setCursor(first.next_cursor)
        setMissed(false)
        setStatus('ready')
        return true
      } catch {
        // Recarga que falha não apaga a lista; se ela tomou o lugar da primeira carga, ainda não há lista.
        if (id === request.current) setStatus((s) => (s === 'loading' ? 'error' : s))
        return false
      }
    },
    [channelId, sort, tag, q]
  )

  useEffect(() => {
    setPage(EMPTY)
    setCursor(undefined)
    setMissed(false)
    void load(false)
    return onRealtimeReconnect(() => void load(true))
  }, [load])

  useEffect(() => joinRoom(`channel:${channelId}`), [channelId])

  useEffect(() => {
    if (!sort) return
    const filter: PostFilter = { sort, tag, q }
    return onWsEvent((event) => {
      if (missesPost(shown.current.page, event, channelId, filter, Boolean(shown.current.cursor))) setMissed(true)
      setPage((current) => applyForumEvent(current, event, channelId, filter) ?? current)
    })
  }, [channelId, sort, tag, q])

  const loadMore = async (): Promise<void> => {
    if (!cursor || !sort || loadingMore) return
    const id = request.current
    setLoadingMore(true)
    try {
      const next = await listPosts(channelId, { sort, tag, q }, cursor)
      if (id !== request.current) return
      setPage((current) => joinPages(current, next))
      setCursor(next.next_cursor)
    } catch {
      // a próxima rolagem tenta de novo
    } finally {
      setLoadingMore(false)
    }
  }

  return { ...page, status, loadingMore, missed: missed && status === 'ready', refresh: () => load(true), loadMore: () => void loadMore(), retry: () => void load(false) }
}
