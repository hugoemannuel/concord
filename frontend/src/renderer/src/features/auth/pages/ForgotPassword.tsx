import { useState } from 'react'
import { Link } from 'react-router-dom'
import AuthLayout from '../components/AuthLayout'
import { AuthBanner, AuthField, AuthTitle } from '../components/AuthParts'
import Button from '../../../shared/ui/Button'
import { ArrowLeftIcon, EnvelopeArt } from '../../../shared/ui/icons'
import { forgotPassword } from '../api/auth'
import { emailError } from '../lib/authForms'
import { emailActionErrorMessage } from '../lib/loginError'
import { AUTH_NOTES, lampLevel, resendLabel } from '../lib/authScene'
import { useCountdown, useShake } from '../hooks/useAuthScene'

const RESEND_SECONDS = 45

const BACK_LINK = 'text-ds-sm font-semibold text-link underline underline-offset-3 self-center'

/** Link enviado: confira o e-mail, com o reenviar liberado depois de 45 s. */
function Sent({
  email,
  onResend,
  onOtherEmail
}: {
  email: string
  onResend: () => Promise<void>
  onOtherEmail: () => void
}): React.JSX.Element {
  const { left, restart } = useCountdown(RESEND_SECONDS)
  const [resent, setResent] = useState(false)
  const resend = async (): Promise<void> => {
    restart()
    await onResend()
    setResent(true)
  }
  return (
    <AuthLayout light={lampLevel('enviado', 0)} note={AUTH_NOTES.enviado}>
      <div className="auth-screen flex flex-1 flex-col gap-4.5">
        <div className="flex justify-center">
          <EnvelopeArt className="h-22 w-28" />
        </div>
        <AuthTitle
          before="Olha seu "
          mark="e-mail"
          center
          sub={
            <>
              Se existir uma conta com <b className="break-all text-strong">{email}</b>, o link
              chega em instantes. Ele vale por 1 hora.
            </>
          }
        />
        {resent && (
          <p role="status" className="text-center text-ds-sm text-success">
            Mandamos de novo.
          </p>
        )}
        <div className="mt-auto flex flex-col gap-3 pt-1">
          <Link
            to="/login"
            className="btn-lamp focus-ring flex min-h-11 items-center justify-center text-ds-md"
          >
            Voltar pro login
          </Link>
          <Button
            variant="ghost"
            size="lg"
            className="w-full"
            disabled={left > 0}
            onClick={() => void resend()}
          >
            {resendLabel(left)}
          </Button>
          <button type="button" className={`focus-ring ${BACK_LINK}`} onClick={onOtherEmail}>
            Usar outro e-mail
          </button>
        </div>
      </div>
    </AuthLayout>
  )
}

function ForgotPassword(): React.JSX.Element {
  const [email, setEmail] = useState('')
  const [fieldError, setFieldError] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const [sent, setSent] = useState(false)
  const { shake, trigger } = useShake()

  const send = async (): Promise<boolean> => {
    try {
      await forgotPassword(email.trim())
      return true
    } catch (err) {
      setError(emailActionErrorMessage(err))
      trigger()
      return false
    }
  }

  const handleSubmit = async (e: React.FormEvent): Promise<void> => {
    e.preventDefault()
    setError(null)
    const invalid = emailError(email)
    setFieldError(invalid)
    if (invalid) return trigger()
    setLoading(true)
    setSent(await send())
    setLoading(false)
  }

  if (sent) {
    return (
      <Sent
        email={email.trim()}
        onResend={async () => {
          await send()
        }}
        onOtherEmail={() => setSent(false)}
      />
    )
  }

  return (
    <AuthLayout
      light={lampLevel('esqueci', email ? 1 : 0, error !== null)}
      shake={shake}
      note={AUTH_NOTES.esqueci}
    >
      <form className="auth-screen flex flex-1 flex-col gap-4.5" onSubmit={handleSubmit} noValidate>
        <div className="-mt-2 -ml-2.5 flex min-h-10 items-center">
          <Link
            to="/login"
            aria-label="Voltar para o login"
            className="focus-ring grid size-10 place-items-center rounded-md text-interactive-normal hover:bg-fg/10 hover:text-interactive-hover sm:size-8"
          >
            <ArrowLeftIcon size={20} />
          </Link>
        </div>
        <AuthTitle
          before="Esqueceu a "
          mark="senha"
          after="?"
          sub="Diz o e-mail da sua conta que a gente manda um link pra criar outra."
        />
        <AuthField
          label="E-mail"
          name="email"
          type="email"
          autoComplete="email"
          autoCapitalize="none"
          spellCheck={false}
          value={email}
          error={fieldError}
          onChange={(e) => {
            setEmail(e.target.value)
            setFieldError(null)
          }}
          autoFocus
        />
        {error && <AuthBanner tone="error">{error}</AuthBanner>}
        <div className="mt-auto flex flex-col gap-3 pt-1">
          <Button type="submit" variant="lamp" size="lg" className="w-full" disabled={loading}>
            {loading ? 'Mandando…' : 'Mandar link'}
          </Button>
          <Link to="/login" className={BACK_LINK}>
            Lembrei, voltar pro login
          </Link>
        </div>
      </form>
    </AuthLayout>
  )
}

export { Sent as ForgotPasswordSent }

export default ForgotPassword
