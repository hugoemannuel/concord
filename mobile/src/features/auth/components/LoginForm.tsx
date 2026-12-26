import { useState } from 'react'
import { StyleSheet, Text, View } from 'react-native'
import { night } from '../../../shared/theme/tokens'
import { authDeps } from '../lib/authDeps'
import { hasFieldErrors, loginFieldErrors, runLogin, type AuthDeps, type LoginFieldErrors } from '../lib/authFlow'
import { AUTH_NOTES, filledFraction, lampLevel } from '../lib/authScene'
import { buildLoginInput } from '../lib/loginIdentifier'
import { useAuthStore } from '../store/authStore'
import { useFlicker, useShake } from '../hooks/useAuthScene'
import { AuthShell } from './AuthShell'
import { NightButton, NightField } from './NightControls'
import { NightBanner, NightTitle } from './NightParts'

const INVALID_LOGIN = 'E-mail, usuário ou senha não conferem. Confira e tente de novo.'
const NO_ERRORS: LoginFieldErrors = { identifier: null, password: null }

interface LoginFormProps {
  deps?: AuthDeps
  onRegister: () => void
  onForgotPassword: () => void
}

/** A luz pisca entre a resposta do servidor e a entrada no app. */
const withFlicker = (deps: AuthDeps, flicker: () => Promise<void>): AuthDeps => ({
  ...deps,
  login: async (input) => {
    const tokens = await deps.login(input)
    await flicker()
    return tokens
  }
})

/**
 * O caminho de quem ainda não tem conta. `highlight`: o login não bateu; muita gente nova tenta
 * entrar antes de se cadastrar, então o botão fica cheio.
 */
function RegisterInvite({ highlight, onRegister }: { highlight: boolean; onRegister: () => void }) {
  const line = <View style={[styles.line, highlight && styles.lineStrong]} />
  return (
    <>
      <View style={styles.divider}>
        {line}
        <Text style={[styles.dividerText, highlight && styles.dividerStrong]}>Primeira vez aqui?</Text>
        {line}
      </View>
      <NightButton kind={highlight ? 'filled' : 'outline'} title="Criar conta" onPress={onRegister} />
    </>
  )
}

export function LoginForm({ deps = authDeps, onRegister, onForgotPassword }: LoginFormProps) {
  const notice = useAuthStore((s) => s.notice)
  const { flicker, play } = useFlicker()
  const { shake, trigger } = useShake()
  const [identifier, setIdentifier] = useState('')
  const [password, setPassword] = useState('')
  const [errors, setErrors] = useState<LoginFieldErrors>(NO_ERRORS)
  const [invalid, setInvalid] = useState(false)
  const [failure, setFailure] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)

  async function submit(): Promise<void> {
    const fieldErrors = loginFieldErrors(identifier, password)
    setErrors(fieldErrors)
    setFailure(null)
    setInvalid(false)
    if (hasFieldErrors(fieldErrors)) return trigger()
    setLoading(true)
    const outcome = await runLogin(withFlicker(deps, play), buildLoginInput(identifier, password))
    setLoading(false)
    if (outcome.kind === 'ok') return
    setInvalid(outcome.kind === 'invalid')
    setFailure(outcome.kind === 'invalid' ? INVALID_LOGIN : outcome.message)
    trigger()
  }

  const light = flicker ?? lampLevel('login', filledFraction([identifier, password]), failure !== null)

  return (
    <AuthShell light={light} shake={shake} note={AUTH_NOTES.login}>
      <NightTitle before="Entrar na " mark="Salinha" sub="Com seu e-mail ou nome de usuário." />
      {notice ? <NightBanner tone="success" message={notice} /> : null}
      <NightField
        label="E-mail ou nome de usuário"
        value={identifier}
        onChangeText={setIdentifier}
        error={errors.identifier}
        invalid={invalid}
        autoCapitalize="none"
        autoComplete="username"
        autoCorrect={false}
      />
      <NightField
        label="Senha"
        value={password}
        onChangeText={setPassword}
        error={errors.password}
        invalid={invalid}
        reveal
        autoComplete="current-password"
      />
      <View style={styles.forgot}>
        <NightButton kind="quiet" title="Esqueci a senha" onPress={onForgotPassword} />
      </View>
      {failure ? <NightBanner tone="error" message={failure} /> : null}
      <NightButton title="Entrar" onPress={submit} loading={loading} />
      <RegisterInvite highlight={invalid} onRegister={onRegister} />
    </AuthShell>
  )
}

const styles = StyleSheet.create({
  forgot: { alignItems: 'flex-end', marginTop: -12 },
  divider: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  line: { flex: 1, height: 1, backgroundColor: night.lineSoft },
  lineStrong: { backgroundColor: night.line },
  dividerText: { color: night.muted, fontSize: 14 },
  dividerStrong: { color: night.text, fontSize: 16, fontWeight: '600' }
})
