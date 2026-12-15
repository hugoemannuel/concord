import { fetchAccess } from '../api/admin'
import { accessFailure } from '../lib/apiFailure'
import { useLoad } from './useLoad'

export type AccessState = 'loading' | 'ok' | 'not-found' | 'error'

/** O portão do painel: pergunta ao servidor se a conta é do time. */
export function useAdminAccess(): { access: AccessState; retry: () => void } {
  const { state, reload } = useLoad(fetchAccess, 'acesso')
  if (state.status === 'error') return { access: accessFailure(state.error), retry: reload }
  return { access: state.status === 'ready' ? 'ok' : 'loading', retry: reload }
}
