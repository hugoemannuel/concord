import { useEffect, useMemo } from 'react'
import { useLocation } from 'react-router-dom'
import RequireAuth from '../../auth/components/RequireAuth'
import { authPathWithReturn } from '../../auth/lib/authReturn'
import { useAuthStore } from '../../auth/store/authStore'
import { logoutAndReset } from '../../profile/store/meActions'
import { looksLikeDesktop } from '../../../shared/lib/appLaunch'
import { IS_WEB } from '../../../shared/lib/config'
import AuthorizeCard from '../components/AuthorizeCard'
import { AuthorizeFrame, AuthorizeMessage, HomeLink } from '../components/AuthorizeFrame'
import SignInFirst from '../components/SignInFirst'
import { authorizePath, parseAuthorizeSearch, type AuthorizeRequest } from '../lib/authorizeRequest'
import { useAuthorizationStore } from '../store/authorizationStore'

function IncompleteLink(): React.JSX.Element {
  return (
    <AuthorizeFrame>
      <div className="flex flex-col gap-5">
        <AuthorizeMessage role="alert" title="Não deu para ligar o programa">
          Este link está incompleto. Comece de novo pelo programa que você quer ligar.
        </AuthorizeMessage>
        <HomeLink />
      </div>
    </AuthorizeFrame>
  )
}

function SignedIn({ request }: { request: AuthorizeRequest }): React.JSX.Element | null {
  const user = useAuthStore((s) => s.user)
  const {
    request: loaded,
    view,
    granted,
    sending,
    notice,
    load,
    toggle,
    decide
  } = useAuthorizationStore()
  useEffect(() => void load(request), [load, request])
  if (!user) return null
  return (
    <AuthorizeCard
      // O pedido anterior pode ainda estar no store no primeiro desenho.
      view={loaded === request ? view : { kind: 'loading' }}
      user={user}
      granted={granted}
      sending={sending}
      notice={notice}
      web={IS_WEB}
      onToggle={toggle}
      onDecide={(approve) => void decide(approve)}
      onRetry={() => void load(request)}
      onSwitchAccount={() =>
        void logoutAndReset(authPathWithReturn('/login', authorizePath(request)))
      }
    />
  )
}

/**
 * /autorizar?…: um programa (Claude, Cursor...) pede para usar a conta
 * (docs/adr/0135). Fica fora da casca do app e cuida do próprio login, para
 * voltar ao pedido depois de entrar.
 */
export default function AuthorizePage(): React.JSX.Element {
  const { search } = useLocation()
  const request = useMemo(() => parseAuthorizeSearch(search), [search])
  const signedIn = useAuthStore((s) => Boolean(s.accessToken))

  if (!request) return <IncompleteLink />
  if (!signedIn) {
    const computer = IS_WEB && looksLikeDesktop(navigator.userAgent, navigator.maxTouchPoints)
    return <SignInFirst request={request} computer={computer} />
  }
  return (
    <RequireAuth>
      <SignedIn request={request} />
    </RequireAuth>
  )
}
