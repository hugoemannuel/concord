import { fetchAccess } from '../../admin/api/admin'
import { accessFailure } from '../../admin/lib/apiFailure'
import { useAvisosStore } from '../../announcements/store/avisosStore'
import { useLoad } from './useLoad'

export type AccessState = 'loading' | 'ok' | 'not-found' | 'error'

/**
 * A conta é do time? Quem já se sabe que é entra direto; senão pergunta ao servidor (link aberto antes de os avisos
 * carregarem). A tela só esconde: cada pedido é conferido no servidor.
 */
export function useTeamAccess(): { access: AccessState; retry: () => void } {
  const known = useAvisosStore((s) => s.canManage)
  const { state, busy, reload } = useLoad(fetchAccess, known ? null : 'acesso')
  if (known) return { access: 'ok', retry: reload }
  if (state.status === 'error' && !busy) return { access: accessFailure(state.error), retry: reload }
  return { access: state.status === 'ready' ? 'ok' : 'loading', retry: reload }
}
