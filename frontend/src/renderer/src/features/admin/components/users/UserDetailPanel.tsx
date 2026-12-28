import { useAuthStore } from '../../../auth/store/authStore'
import type { UserRow } from '../../api/admin'
import { useUserDetail } from '../../hooks/useUsers'
import type { UserActionKind } from '../../lib/userActions'
import { DetailFailure, Loading } from '../LoadNotice'
import { UserActions } from './UserActions'
import { UserDetailView } from './UserDetailView'

const noop = (): void => {}

/**
 * O detalhe da conta aberta, com as ações do time. Depois de uma ação ou edição,
 * busca o detalhe de novo e avisa (`onAction` / `onRowPatch`) para a linha da busca acompanhar.
 */
export function UserDetailPanel({
  id,
  onAction,
  onRowPatch = noop
}: {
  id: string
  onAction: (kind: UserActionKind) => void
  onRowPatch?: (patch: Partial<UserRow>) => void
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
  const editDone = (changes: Partial<UserRow>): void => {
    reload()
    onRowPatch(changes)
  }
  return (
    <>
      <UserDetailView user={state.data} now={new Date()} />
      <UserActions user={state.data} myId={myId} busy={busy} onDone={done} onEditDone={editDone} />
    </>
  )
}
