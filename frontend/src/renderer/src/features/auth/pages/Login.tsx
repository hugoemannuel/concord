import { useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import AuthLayout from '../components/AuthLayout'
import { AuthBanner, AuthField, AuthTitle } from '../components/AuthParts'
import PunishmentNotice from '../components/PunishmentNotice'
import InviteCard from '../components/InviteCard'
import Button from '../../../shared/ui/Button'
import { login } from '../api/auth'
import { buildLoginInput } from '../lib/loginIdentifier'
import {
  hasFieldErrors,
  loginFieldErrors,
  noticeFromState,
  runLogin,
  type LoginDeps,
  type LoginOutcome
} from '../lib/loginFlow'
import { AUTH_NOTES, lampLevel } from '../lib/authScene'
import { authPathFromSearch, loginHint, returnPathFromSearch } from '../lib/authReturn'
import { useFlicker, useInvitePreview, useShake } from '../hooks/useAuthScene'
import ConnectionDetails from '../../../shared/ui/ConnectionDetails'
import { getMe } from '../../profile/api/users'
import { useAuthStore } from '../store/authStore'
import { useInviteLinkStore } from '../../servers/store/inviteLinkStore'
import { inviteCodeFromSearch } from '../../servers/lib/inviteLink'

const INVALID_LOGIN = 'E-mail, usuário ou senha não conferem. Confira e tente de novo.'

// A luz pisca entre a resposta do servidor e a entrada (com os tokens guardados
// a rota redireciona na hora).
const loginDeps = (flicker: () => Promise<void>): LoginDeps => ({
  login: async (input) => {
    const tokens = await login(input)
    await flicker()
    return tokens
  },
  getMe,
  setTokens: useAuthStore.getState().setTokens,
  setUser: useAuthStore.getState().setUser,
  openInvite: (code) => useInviteLinkStore.getState().open(code)
})

type LoginError = Exclude<LoginOutcome, { kind: 'ok' }>

/** Aviso de erro do login; sem conexão, com os detalhes (versão, endereço, erro real). */
export function LoginErrorBanner({
  error
}: {
  error: LoginError | null
}): React.JSX.Element | null {
  if (!error) return null
  if (error.kind === 'invalid') return <AuthBanner tone="error">{INVALID_LOGIN}</AuthBanner>
  if (error.kind === 'punished') return <PunishmentNotice punishment={error.punishment} />
  return (
    <AuthBanner tone="error">
      <p>{error.message}</p>
      {error.offline && <ConnectionDetails className="mt-1 text-danger" />}
    </AuthBanner>
  )
}

/**
 * O caminho de quem ainda não tem conta. `highlight`: o login não bateu; muita gente nova
 * tenta entrar antes de se cadastrar, então o botão fica cheio, do lado do aviso.
 */
export function RegisterInvite({
  to,
  highlight
}: {
  to: string
  highlight: boolean
}): React.JSX.Element {
  const line = <span className={`h-px flex-1 ${highlight ? 'bg-fg/40' : 'bg-fg/20'}`} />
  return (
    <>
      <div
        className={`flex items-center gap-3 ${highlight ? 'text-ds-md font-semibold text-strong' : 'text-ds-sm text-muted'}`}
      >
        {line}
        Primeira vez aqui?
        {line}
      </div>
      <Link
        to={to}
        className={`focus-ring flex min-h-11 items-center justify-center rounded-lg border-2 text-ds-md font-bold ${
          highlight
            ? 'border-brand bg-brand text-[var(--bg-floating)] hover:border-[var(--text-brand)] hover:bg-[var(--text-brand)]'
            : 'border-strong text-strong hover:bg-fg/10'
        }`}
      >
        Criar conta
      </Link>
    </>
  )
}

function Login(): React.JSX.Element {
  const navigate = useNavigate()
  const location = useLocation()
  const notice = noticeFromState(location.state)
  // Veio de um link de convite: depois de entrar, abre a confirmação.
  const inviteCode = inviteCodeFromSearch(location.search)
  const invite = useInvitePreview(inviteCode)
  const { flicker, play } = useFlicker()
  const { shake, trigger } = useShake()

  const [identifier, setIdentifier] = useState('')
  const [password, setPassword] = useState('')
  const [identifierErr, setIdentifierErr] = useState<string | null>(null)
  const [passwordErr, setPasswordErr] = useState<string | null>(null)
  const [error, setError] = useState<LoginError | null>(null)
  const [loading, setLoading] = useState(false)

  const applyOutcome = (outcome: LoginOutcome): void => {
    if (outcome.kind === 'ok') {
      // replace: a guarda da rota já pode ter levado ao mesmo lugar.
      void navigate(returnPathFromSearch(location.search) ?? '/', { replace: true })
      return
    }
    setLoading(false)
    setError(outcome)
    trigger()
  }

  const handleSubmit = async (e: React.FormEvent): Promise<void> => {
    e.preventDefault()
    setError(null)
    const fieldErrors = loginFieldErrors(identifier, password)
    setIdentifierErr(fieldErrors.identifier)
    setPasswordErr(fieldErrors.password)
    if (hasFieldErrors(fieldErrors)) return trigger()

    setLoading(true)
    applyOutcome(await runLogin(loginDeps(play), buildLoginInput(identifier, password), inviteCode))
  }

  const filled = (identifier ? 0.5 : 0) + (password ? 0.5 : 0)
  const light = flicker ?? lampLevel('login', filled, error !== null)
  const invalid = error?.kind === 'invalid'

  return (
    <AuthLayout light={light} shake={shake} note={AUTH_NOTES.login}>
      <form className="auth-screen flex flex-1 flex-col gap-4.5" onSubmit={handleSubmit} noValidate>
        {invite && <InviteCard preview={invite} />}
        <AuthTitle
          before="Entrar na "
          mark="Salinha"
          sub={loginHint(location.search)}
        />
        {notice && <AuthBanner tone="success">{notice}</AuthBanner>}
        <AuthField
          label="E-mail ou nome de usuário"
          name="login"
          autoComplete="username"
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          value={identifier}
          error={identifierErr}
          invalid={invalid}
          onChange={(e) => {
            setIdentifier(e.target.value)
            setIdentifierErr(null)
          }}
          autoFocus
        />
        <AuthField
          label="Senha"
          name="password"
          type="password"
          reveal
          autoComplete="current-password"
          value={password}
          error={passwordErr}
          invalid={invalid}
          onChange={(e) => {
            setPassword(e.target.value)
            setPasswordErr(null)
          }}
          aside={
            <Link
              to="/forgot-password"
              className="text-ds-sm font-semibold text-link underline underline-offset-3"
            >
              Esqueci a senha
            </Link>
          }
        />
        <LoginErrorBanner error={error} />
        <div className="mt-auto flex flex-col gap-3 pt-1">
          <Button type="submit" variant="lamp" size="lg" className="w-full" disabled={loading}>
            {loading ? 'Acendendo a luz…' : 'Entrar'}
          </Button>
          <RegisterInvite to={authPathFromSearch('/register', location.search)} highlight={invalid} />
        </div>
      </form>
    </AuthLayout>
  )
}

export default Login
