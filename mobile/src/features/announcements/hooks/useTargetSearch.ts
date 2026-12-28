// Porte do desktop (frontend/src/renderer/src/features/announcements/hooks/useTargetSearch.ts).
import { searchServers, searchUsers } from '../../admin/api/admin'
import { personName } from '../../admin/lib/accounts'
import { plural } from '../../admin/lib/format'
import { useSettled } from '../../bots/hooks/useSettled'
import { useLoad } from '../../team/hooks/useLoad'

export type TargetKind = 'usuario' | 'servidor'

export interface TargetOption {
  id: string
  /** Rótulo guardado no rascunho ("@ana" ou "Clube"). */
  label: string
  /** Nome na lista de resultados. */
  primary: string
  /** Embaixo do nome ("@ana" ou "12 membros"). */
  secondary: string
  avatarUrl: string
}

const MAX_OPTIONS = 8

async function findUsers(q: string): Promise<TargetOption[]> {
  const { users } = await searchUsers(q, 1)
  return (users ?? [])
    .filter((u) => !u.is_bot)
    .slice(0, MAX_OPTIONS)
    .map((u) => ({ id: u.id, label: `@${u.username}`, primary: personName(u), secondary: `@${u.username}`, avatarUrl: u.avatar_url }))
}

async function findServers(q: string): Promise<TargetOption[]> {
  const { servers } = await searchServers(q, 1)
  return (servers ?? []).slice(0, MAX_OPTIONS).map((s) => ({ id: s.id, label: s.name, primary: s.name, secondary: plural(s.members, 'membro', 'membros'), avatarUrl: s.icon_url }))
}

/** A chave leva o tipo: resultado de conta nunca aparece como servidor. */
const searchKey = (kind: TargetKind, q: string): string => JSON.stringify([kind, q])

function findTargets(key: string): Promise<TargetOption[]> {
  const [kind, q] = JSON.parse(key) as [TargetKind, string]
  return kind === 'usuario' ? findUsers(q) : findServers(q)
}

/** Busca contas ou servidores para receber o aviso (a 1ª página, até 8). */
export function useTargetSearch(kind: TargetKind, query: string): { items: TargetOption[]; loading: boolean; failed: boolean } {
  const term = query.trim()
  const settled = useSettled(term)
  const { state } = useLoad(findTargets, searchKey(kind, settled))
  if (settled !== term || state.status === 'loading') return { items: [], loading: true, failed: false }
  return { items: state.status === 'ready' ? state.data : [], loading: false, failed: state.status === 'error' }
}
