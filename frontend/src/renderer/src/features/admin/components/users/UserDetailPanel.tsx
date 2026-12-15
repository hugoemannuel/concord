import { useAuthStore } from '../../../auth/store/authStore'
import { useUserDetail } from '../../hooks/useUsers'
import { LoadError, Loading } from '../LoadNotice'
import { UserActions } from './UserActions'
import { UserDetailView } from './UserDetailView'

/** O detalhe da conta aberta, com as ações do time. */
export function UserDetailPanel({ id }: { id: string }): React.JSX.Element {
  const myId = useAuthStore((s) => s.user?.id ?? null)
  const { state, reload } = useUserDetail(id)
  if (state.status === 'loading') return <Loading />
  if (state.status === 'error') return <LoadError onRetry={reload} />
  return (
    <>
      <UserDetailView user={state.data} now={new Date()} />
      <UserActions user={state.data} myId={myId} onDone={reload} />
    </>
  )
}
