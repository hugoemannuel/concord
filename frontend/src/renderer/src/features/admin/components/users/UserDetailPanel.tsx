import { useAuthStore } from '../../../auth/store/authStore'
import { useUserDetail } from '../../hooks/useUsers'
import type { UserActionKind } from '../../lib/userActions'
import { DetailFailure, Loading } from '../LoadNotice'
import { UserActions } from './UserActions'
import { UserDetailView } from './UserDetailView'

/**
 * O detalhe da conta aberta, com as ações do time. Depois de uma ação, busca
 * o detalhe de novo e avisa (`onAction`) para a linha da busca acompanhar.
 */
export function UserDetailPanel({
  id,
  onAction
}: {
  id: string
  onAction: (kind: UserActionKind) => void
}): React.JSX.Element {
  const myId = useAuthStore((s) => s.user?.id ?? null)
  const { state, busy, reload } = useUserDetail(id)
  if (state.status === 'loading') return <Loading />
  if (state.status === 'error') {
    return <DetailFailure error={state.error} notFound="Conta não encontrada." onRetry={reload} />
  }
  const done = (kind: UserActionKind): void => {
    reload()
    onAction(kind)
  }
  return (
    <>
      <UserDetailView user={state.data} now={new Date()} />
      <UserActions user={state.data} myId={myId} busy={busy} onDone={done} />
    </>
  )
}
