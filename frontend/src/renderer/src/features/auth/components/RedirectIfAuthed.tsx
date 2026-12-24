import { useEffect } from 'react'
import { Navigate, useLocation } from 'react-router-dom'
import { useAuthStore } from '../store/authStore'
import { returnPathFromSearch } from '../lib/authReturn'
import { inviteCodeFromSearch } from '../../servers/lib/inviteLink'
import { useInviteLinkStore } from '../../servers/store/inviteLinkStore'

function RedirectIfAuthed({ children }: { children: React.ReactElement }): React.JSX.Element {
  const accessToken = useAuthStore((s) => s.accessToken)
  const { search } = useLocation()
  const inviteCode = inviteCodeFromSearch(search)
  // Já logado num /login?convite=…: segue direto para a confirmação.
  useEffect(() => {
    if (accessToken && inviteCode) useInviteLinkStore.getState().open(inviteCode)
  }, [accessToken, inviteCode])
  // …ou volta para o pedido do programa (/login?voltar=/autorizar?…).
  if (accessToken) return <Navigate to={returnPathFromSearch(search) ?? '/'} replace />
  return children
}

export default RedirectIfAuthed
