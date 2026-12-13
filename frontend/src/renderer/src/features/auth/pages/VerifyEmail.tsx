import { useEffect, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import AuthLayout from '../components/AuthLayout'
import { AuthTitle, LoadingDots } from '../components/AuthParts'
import { EnvelopeArt } from '../../../shared/ui/icons'
import { verifyEmail } from '../api/auth'
import { emailActionErrorMessage } from '../lib/loginError'
import { getMe } from '../../profile/api/users'
import { useAuthStore } from '../store/authStore'
import { AUTH_NOTES, lampLevel } from '../lib/authScene'

type State = { kind: 'loading' } | { kind: 'ok' } | { kind: 'error'; message: string }

const INVALID: State = { kind: 'error', message: 'Este link é inválido ou expirou. Peça um novo.' }
// Luz e bilhete de cada estado: acende ao confirmar, apaga no erro.
const SCENE: Record<State['kind'], { light: number; note?: string }> = {
  loading: { light: 0.5 },
  ok: { light: 1, note: AUTH_NOTES.confirmado },
  error: { light: lampLevel('confirmado', 0, true) }
}
const CTA = 'btn-lamp focus-ring flex min-h-11 items-center justify-center text-ds-md'

/** Quem já está logado neste navegador deixa de ver o aviso na hora. */
async function refreshUser(setUser: (u: Awaited<ReturnType<typeof getMe>>) => void): Promise<void> {
  if (!useAuthStore.getState().accessToken) return
  try {
    setUser(await getMe())
  } catch {
    // o próximo carregamento do app atualiza
  }
}

/** Confirma o token do link uma vez só (o StrictMode roda o efeito duas vezes em dev). */
function useVerify(token: string): State {
  const setUser = useAuthStore((s) => s.setUser)
  const [state, setState] = useState<State>(token ? { kind: 'loading' } : INVALID)
  const started = useRef(false)
  useEffect(() => {
    if (!token || started.current) return
    started.current = true
    verifyEmail(token)
      .then(() => {
        setState({ kind: 'ok' })
        return refreshUser(setUser)
      })
      .catch((err) => setState({ kind: 'error', message: emailActionErrorMessage(err) }))
  }, [token, setUser])
  return state
}

export function VerifyResult({
  state,
  home,
  authed
}: {
  state: State
  home: string
  authed: boolean
}): React.JSX.Element {
  if (state.kind === 'loading') {
    return (
      <div className="auth-screen flex flex-col items-center gap-4 py-6 text-center">
        <AuthTitle before="Confirmando seu " mark="e-mail" after="…" center />
        <LoadingDots />
      </div>
    )
  }
  if (state.kind === 'ok') {
    return (
      <div className="auth-screen flex flex-col gap-4.5">
        <div className="flex justify-center">
          <EnvelopeArt checked className="h-23 w-30" />
        </div>
        <AuthTitle
          before="E-mail "
          mark="confirmado"
          after="!"
          sub="Prontinho. Convites e servidores liberados."
          center
        />
        <Link to={home} className={CTA}>
          {authed ? 'Abrir a Salinha' : 'Entrar'}
        </Link>
      </div>
    )
  }
  return (
    <div className="auth-screen flex flex-col gap-4.5">
      <AuthTitle before="Não deu pra " mark="confirmar" sub={state.message} />
      <Link to={home} className={CTA}>
        {authed ? 'Voltar ao app e reenviar o e-mail' : 'Ir para o login'}
      </Link>
    </div>
  )
}

function VerifyEmail(): React.JSX.Element {
  const [params] = useSearchParams()
  const state = useVerify(params.get('token') ?? '')
  const authed = Boolean(useAuthStore((s) => s.accessToken))
  const { light, note } = SCENE[state.kind]
  return (
    <AuthLayout light={light} note={note}>
      <VerifyResult state={state} home={authed ? '/' : '/login'} authed={authed} />
    </AuthLayout>
  )
}

export default VerifyEmail
