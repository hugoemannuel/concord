import { useState } from 'react'
import { useShake } from '../hooks/useAuthScene'
import { passwordStrength, strengthLabel, validateReset } from '../lib/authForms'
import { AUTH_NOTES, lampLevel } from '../lib/authScene'
import { emailActionErrorMessage } from '../lib/loginError'
import { AuthShell } from './AuthShell'
import { NightButton, NightField } from './NightControls'
import { NightBanner, NightTitle, StrengthBar } from './NightParts'

interface ResetPasswordFormProps {
  token: string
  /** Grava a senha nova e sai para o login. */
  onSave: (token: string, password: string) => Promise<void>
  onAskNewLink: () => void
}

/** Link sem código: pede outro. */
function InvalidLink({ onAskNewLink }: { onAskNewLink: () => void }) {
  return (
    <AuthShell light={lampLevel('nova', 0, true)} note={AUTH_NOTES.esqueci}>
      <NightTitle before="Esse link não " mark="vale" after=" mais" sub="Peça um novo link para criar a senha." />
      <NightButton title="Pedir novo link" onPress={onAskNewLink} />
    </AuthShell>
  )
}

/** Link "redefinir senha" aberto no app (os textos da página do site). */
export function ResetPasswordForm({ token, onSave, onAskNewLink }: ResetPasswordFormProps) {
  const { shake, trigger } = useShake()
  const [password, setPassword] = useState('')
  const [fieldError, setFieldError] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)

  async function submit(): Promise<void> {
    const invalid = validateReset(password).password ?? null
    setError(null)
    setFieldError(invalid)
    if (invalid) return trigger()
    setLoading(true)
    try {
      await onSave(token, password)
    } catch (err) {
      setError(emailActionErrorMessage(err))
      trigger()
    }
    setLoading(false)
  }

  if (!token) return <InvalidLink onAskNewLink={onAskNewLink} />
  const level = passwordStrength(password)
  return (
    <AuthShell light={lampLevel('nova', level / 4, error !== null)} shake={shake} note={AUTH_NOTES.nova}>
      <NightTitle before="Crie uma senha " mark="nova" sub="Ao salvar, a gente desconecta seus outros aparelhos." />
      <NightField
        label="Senha nova"
        reveal
        autoComplete="new-password"
        value={password}
        error={fieldError}
        below={<StrengthBar level={level} label={strengthLabel(level)} />}
        onChangeText={(text) => {
          setPassword(text)
          setFieldError(null)
        }}
      />
      {error ? <NightBanner tone="error" message={error} /> : null}
      <NightButton title="Salvar senha nova" onPress={() => void submit()} loading={loading} />
      {error ? <NightButton kind="quiet" title="Pedir novo link" onPress={onAskNewLink} /> : null}
    </AuthShell>
  )
}
