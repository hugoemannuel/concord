import { useEffect, useState } from 'react'
import { searchServers, searchUsers } from '../../admin/api/admin'

export interface TargetOption {
  id: string
  /** Rótulo salvo no rascunho (ex.: "@ana" ou "Clube"). */
  label: string
  /** Nome principal na lista de resultados. */
  primary: string
  /** Detalhe secundário (ex.: "@ana" ou "12 membros"). */
  secondary: string
  avatarUrl: string
  kind: 'usuario' | 'servidor'
}

const DEBOUNCE_MS = 220

async function loadOptions(kind: 'usuario' | 'servidor', q: string): Promise<TargetOption[]> {
  if (kind === 'usuario') {
    const page = await searchUsers(q, 1)
    return page.users
      .filter((u) => !u.is_bot)
      .slice(0, 8)
      .map((u) => ({
        id: u.id,
        label: `@${u.username}`,
        primary: u.display_name || `@${u.username}`,
        secondary: `@${u.username}`,
        avatarUrl: u.avatar_url,
        kind: 'usuario'
      }))
  }
  const page = await searchServers(q, 1)
  return page.servers.slice(0, 8).map((s) => ({
    id: s.id,
    label: s.name,
    primary: s.name,
    secondary: s.members === 1 ? '1 membro' : `${s.members} membros`,
    avatarUrl: s.icon_url,
    kind: 'servidor'
  }))
}

interface SearchState {
  key: string
  items: TargetOption[]
  failed: boolean
}

/** Busca paginada (1ª página, até 8 resultados) de usuários ou servidores no painel. */
export function useTargetSearch(
  kind: 'usuario' | 'servidor',
  query: string
): { items: TargetOption[]; loading: boolean; failed: boolean } {
  const trimmed = query.trim()
  const key = `${kind}:${trimmed}`
  const [state, setState] = useState<SearchState>({ key: '', items: [], failed: false })

  useEffect(() => {
    let active = true
    const timer = setTimeout(() => {
      void loadOptions(kind, trimmed)
        .then((items) => {
          if (active) setState({ key, items, failed: false })
        })
        .catch(() => {
          if (active) setState({ key, items: [], failed: true })
        })
    }, DEBOUNCE_MS)
    return () => {
      active = false
      clearTimeout(timer)
    }
  }, [kind, trimmed, key])

  const loading = state.key !== key
  return { items: loading ? [] : state.items, loading, failed: loading ? false : state.failed }
}
