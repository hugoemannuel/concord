import { showToast } from '../../../shared/store/toastStore'
import { useAuthStore, type User } from '../../auth/store/authStore'
import type { ChosenStatus } from '../../friends/lib/presenceStatus'
import { setMyStatus } from '../api/users'

interface Deps {
  save: (status: ChosenStatus) => Promise<User>
  notify: (message: string, tone: 'error') => void
}

const DEFAULT_DEPS: Deps = { save: setMyStatus, notify: showToast }

/** Põe o status no usuário logado agora (se ainda houver um). */
function patchMyStatus(status: ChosenStatus | undefined): void {
  const { user, setUser } = useAuthStore.getState()
  if (user) setUser({ ...user, status })
}

/** Troca o meu status na hora e desfaz se o servidor recusar (o changeMyStatus do desktop). */
export async function changeMyStatus(status: ChosenStatus, deps: Deps = DEFAULT_DEPS): Promise<void> {
  const user = useAuthStore.getState().user
  if (!user || user.status === status) return
  const previous = user.status
  patchMyStatus(status)
  try {
    const saved = await deps.save(status)
    patchMyStatus(saved.status ?? status)
  } catch {
    patchMyStatus(previous)
    deps.notify('Não foi possível mudar o status.', 'error')
  }
}
