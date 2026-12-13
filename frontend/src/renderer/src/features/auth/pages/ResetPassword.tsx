import { useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import AuthLayout from '../components/AuthLayout'
import { AuthBanner, AuthField, AuthTitle, PasswordStrength } from '../components/AuthParts'
import Button from '../../../shared/ui/Button'
import { resetPassword } from '../api/auth'
import { passwordStrength, strengthLabel, validateReset } from '../lib/authForms'
import { emailActionErrorMessage } from '../lib/loginError'
import { AUTH_NOTES, lampLevel } from '../lib/authScene'
import { useShake } from '../hooks/useAuthScene'

const NEW_LINK = 'font-semibold text-link underline underline-offset-3'

/** Link sem token: pede outro. */
function InvalidLink(): React.JSX.Element {
  return (
    <AuthLayout light={lampLevel('nova', 0, true)} note={AUTH_NOTES.esqueci}>
      <div className="auth-screen flex flex-col gap-4">
        <AuthTitle
          before="Esse link não "
          mark="vale"
          after=" mais"
          sub="Peça um novo link para criar a senha."
        />
        <Link
          to="/forgot-password"
          className="btn-lamp focus-ring flex min-h-11 items-center justify-center text-ds-md"
        >
          Pedir novo link
        </Link>
      </div>
    </AuthLayout>
  )
}

function ResetPassword(): React.JSX.Element {
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const token = params.get('token') ?? ''
  const { shake, trigger } = useShake()

  const [password, setPassword] = useState('')
  const [fieldError, setFieldError] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)

  const save = async (): Promise<void> => {
    try {
      await resetPassword(token, password)
      navigate('/login', {
        replace: true,
        state: { notice: 'Senha trocada! Agora é só entrar com a nova.' }
      })
    } catch (err) {
      setError(emailActionErrorMessage(err))
      trigger()
    }
  }

  const handleSubmit = async (e: React.FormEvent): Promise<void> => {
    e.preventDefault()
    setError(null)
    const invalid = validateReset(password).password ?? null
    setFieldError(invalid)
    if (invalid) return trigger()
    setLoading(true)
    await save()
    setLoading(false)
  }

  if (!token) return <InvalidLink />

  const level = passwordStrength(password)
  return (
    <AuthLayout
      light={lampLevel('nova', level / 4, error !== null)}
      shake={shake}
      note={AUTH_NOTES.nova}
    >
      <form className="auth-screen flex flex-1 flex-col gap-4.5" onSubmit={handleSubmit} noValidate>
        <AuthTitle
          before="Crie uma senha "
          mark="nova"
          sub="Ao salvar, a gente desconecta seus outros aparelhos."
        />
        <AuthField
          label="Senha nova"
          name="new-password"
          type="password"
          reveal
          autoComplete="new-password"
          value={password}
          error={fieldError}
          below={<PasswordStrength level={level} label={strengthLabel(level)} />}
          onChange={(e) => {
            setPassword(e.target.value)
            setFieldError(null)
          }}
          autoFocus
        />
        {error && (
          <AuthBanner tone="error">
            {error}{' '}
            <Link to="/forgot-password" className={NEW_LINK}>
              Pedir novo link
            </Link>
          </AuthBanner>
        )}
        <div className="mt-auto pt-1">
          <Button type="submit" variant="lamp" size="lg" className="w-full" disabled={loading}>
            {loading ? 'Salvando…' : 'Salvar senha nova'}
          </Button>
        </div>
      </form>
    </AuthLayout>
  )
}

export default ResetPassword
