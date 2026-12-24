import { useEffect, useRef, useState } from 'react'
import { Navigate } from 'react-router-dom'
import Button from '../../../shared/ui/Button'
import { watchAppLaunch } from '../../../shared/lib/appLaunch'
import { authPathWithReturn } from '../../auth/lib/authReturn'
import { DOWNLOAD_URL } from '../../servers/lib/inviteLink'
import { authorizeDeepLink, authorizePath, type AuthorizeRequest } from '../lib/authorizeRequest'
import { AuthorizeFrame, AuthorizeMessage, CardLink } from './AuthorizeFrame'

/** Sem o aplicativo instalado o navegador não faz nada: depois disso, explica. */
const APP_OPEN_TIMEOUT_MS = 1500

type Launch = 'idle' | 'opened' | 'missing'

function LaunchHint({ launch }: { launch: Launch }): React.JSX.Element | null {
  if (launch === 'idle') return null
  if (launch === 'opened') {
    return <>Continue no aplicativo. Se o pedido não apareceu lá, atualize o aplicativo.</>
  }
  return (
    <>
      Não abriu?{' '}
      <a
        href={DOWNLOAD_URL}
        target="_blank"
        rel="noopener noreferrer"
        className="focus-ring rounded font-semibold text-link hover:underline"
      >
        Baixe o aplicativo
      </a>{' '}
      ou entre pelo navegador.
    </>
  )
}

/**
 * Pedido de um programa sem ninguém logado aqui. Num computador a pessoa pode
 * estar logada só no aplicativo: ela escolhe. No resto, direto para o login, que
 * traz de volta ao pedido.
 */
export default function SignInFirst({
  request,
  computer
}: {
  request: AuthorizeRequest
  /** Página web aberta num computador (onde o aplicativo pode estar instalado). */
  computer: boolean
}): React.JSX.Element {
  const [launch, setLaunch] = useState<Launch>('idle')
  const stopWatching = useRef<(() => void) | undefined>(undefined)
  useEffect(() => () => stopWatching.current?.(), [])

  const loginPath = authPathWithReturn('/login', authorizePath(request))
  if (!computer) return <Navigate to={loginPath} replace />

  const openApp = (): void => {
    setLaunch('idle')
    stopWatching.current?.()
    stopWatching.current = watchAppLaunch(
      window,
      document,
      APP_OPEN_TIMEOUT_MS,
      () => setLaunch('missing'),
      () => setLaunch('opened')
    )
    window.location.href = authorizeDeepLink(request)
  }

  return (
    <AuthorizeFrame>
      <div className="flex flex-col gap-5">
        <AuthorizeMessage role="status" title="Um programa quer usar a sua conta">
          Entre para ver quem é e o que ele pede. Se você já usa o aplicativo da Salinha neste
          computador, pode responder por lá.
        </AuthorizeMessage>
        <div className="flex flex-col gap-2">
          <Button size="lg" onClick={openApp}>
            Abrir no aplicativo
          </Button>
          <CardLink to={loginPath}>Entrar pelo navegador</CardLink>
        </div>
        <p role="status" className="text-ds-sm text-secondary">
          <LaunchHint launch={launch} />
        </p>
      </div>
    </AuthorizeFrame>
  )
}
