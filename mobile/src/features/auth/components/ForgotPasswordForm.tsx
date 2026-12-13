import { useState } from 'react'
import { StyleSheet, Text } from 'react-native'
import { night } from '../../../shared/theme/tokens'
import { authDeps } from '../lib/authDeps'
import { runForgotPassword, type AuthDeps } from '../lib/authFlow'
import { emailError } from '../lib/authForms'
import { AUTH_NOTES, lampLevel, resendLabel } from '../lib/authScene'
import { useCountdown, useShake } from '../hooks/useAuthScene'
import { AuthShell } from './AuthShell'
import { NightButton, NightField } from './NightControls'
import { NightBanner, NightTitle } from './NightParts'

const RESEND_SECONDS = 45

interface ForgotPasswordFormProps {
  deps?: AuthDeps
  onBack: () => void
}

/** Link enviado: confira o e-mail, com o reenviar liberado depois de 45 s. */
function Sent({ email, onResend, onBack, onOtherEmail }: { email: string; onResend: () => Promise<void>; onBack: () => void; onOtherEmail: () => void }) {
  const { left, restart } = useCountdown(RESEND_SECONDS)
  const [resent, setResent] = useState(false)
  const resend = async (): Promise<void> => {
    restart()
    await onResend()
    setResent(true)
  }
  return (
    <AuthShell light={lampLevel('enviado', 0)} note={AUTH_NOTES.enviado}>
      <NightTitle
        before="Olha seu "
        mark="e-mail"
        sub={`Se existir uma conta com ${email}, o link chega em instantes. Ele vale por 1 hora.`}
      />
      {resent ? <Text style={styles.resent}>Mandamos de novo.</Text> : null}
      <NightButton title="Voltar pro login" onPress={onBack} />
      <NightButton kind="outline" title={resendLabel(left)} onPress={() => void resend()} disabled={left > 0} />
      <NightButton kind="quiet" title="Usar outro e-mail" onPress={onOtherEmail} />
    </AuthShell>
  )
}

export function ForgotPasswordForm({ deps = authDeps, onBack }: ForgotPasswordFormProps) {
  const { shake, trigger } = useShake()
  const [email, setEmail] = useState('')
  const [fieldError, setFieldError] = useState<string | null>(null)
  const [failure, setFailure] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const [sent, setSent] = useState(false)

  async function send(): Promise<boolean> {
    const outcome = await runForgotPassword(deps, email)
    if (outcome.kind === 'ok') return true
    setFailure(outcome.message)
    trigger()
    return false
  }

  async function submit(): Promise<void> {
    const invalid = emailError(email)
    setFieldError(invalid)
    setFailure(null)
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
        onBack={onBack}
        onOtherEmail={() => setSent(false)}
      />
    )
  }

  return (
    <AuthShell light={lampLevel('esqueci', email ? 1 : 0, failure !== null)} shake={shake} note={AUTH_NOTES.esqueci}>
      <NightTitle
        before="Esqueceu a "
        mark="senha"
        after="?"
        sub="Diz o e-mail da sua conta que a gente manda um link pra criar outra."
      />
      <NightField
        label="E-mail"
        value={email}
        onChangeText={setEmail}
        error={fieldError}
        keyboardType="email-address"
        autoCapitalize="none"
        autoComplete="email"
        autoCorrect={false}
      />
      {failure ? <NightBanner tone="error" message={failure} /> : null}
      <NightButton title="Mandar link" onPress={submit} loading={loading} />
      <NightButton kind="quiet" title="Lembrei, voltar pro login" onPress={onBack} />
    </AuthShell>
  )
}

const styles = StyleSheet.create({
  resent: { color: night.success, fontSize: 14 }
})
