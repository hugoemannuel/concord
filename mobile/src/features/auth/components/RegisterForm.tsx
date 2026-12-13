import { StyleSheet, Text, View } from 'react-native'
import { MIN_TOUCH, night } from '../../../shared/theme/tokens'
import { authDeps } from '../lib/authDeps'
import type { AuthDeps } from '../lib/authFlow'
import type { RegisterValues } from '../lib/authForms'
import { AUTH_NOTES, filledFraction, lampLevel, type AuthScreen } from '../lib/authScene'
import { useRegisterSteps, type Step } from '../hooks/useRegisterSteps'
import { AuthShell } from './AuthShell'
import { NightButton } from './NightControls'
import { NightBanner, StepLights } from './NightParts'
import { RegisterDone, StepAccess, StepBirthday, StepYou } from './RegisterSteps'

interface RegisterFormProps {
  deps?: AuthDeps
  onLogin: () => void
}

const SCREEN: Record<Step, AuthScreen> = { 1: 'cad1', 2: 'cad2', 3: 'cad3' }
const STEP_FORMS = { 1: StepYou, 2: StepAccess, 3: StepBirthday }
const SUBMIT: Record<Step, string> = { 1: 'Continuar', 2: 'Continuar', 3: 'Criar conta' }

/** Campos que acendem a luminária em cada passo (o aniversário é opcional). */
const LIT_BY: Record<Step, (v: RegisterValues) => string[]> = {
  1: (v) => [v.displayName, v.username],
  2: (v) => [v.email, v.password],
  3: () => []
}

/** Topo do cadastro: voltar (ao login no passo 1) e o varal de luzinhas. */
function Header({ step, onBack }: { step: Step; onBack: () => void }) {
  return (
    <View style={styles.header}>
      <NightButton kind="quiet" title={step > 1 ? 'Voltar' : 'Voltar pro login'} onPress={onBack} />
      <StepLights step={step} />
    </View>
  )
}

export function RegisterForm({ deps = authDeps, onLogin }: RegisterFormProps) {
  const r = useRegisterSteps(deps)

  if (r.created) {
    return (
      <AuthShell light={1} note={AUTH_NOTES.pronto}>
        <RegisterDone r={r} />
      </AuthShell>
    )
  }

  const Form = STEP_FORMS[r.step]
  const light = r.flicker ?? lampLevel(SCREEN[r.step], filledFraction(LIT_BY[r.step](r.values)), r.failure !== null)

  return (
    <AuthShell light={light} shake={r.shake} note={AUTH_NOTES[SCREEN[r.step]]}>
      <Header step={r.step} onBack={r.step > 1 ? r.back : onLogin} />
      <Form values={r.values} errors={r.errors} set={r.set} />
      {r.failure ? <NightBanner tone="error" message={r.failure} /> : null}
      <NightButton title={SUBMIT[r.step]} onPress={r.submit} loading={r.loading} />
      {r.step === 3 ? (
        <NightButton kind="quiet" title="Pular e criar sem aniversário" onPress={r.skipBirthday} disabled={r.loading} />
      ) : null}
      {r.step === 1 ? (
        <View style={styles.footer}>
          <Text style={styles.muted}>Já tem conta?</Text>
          <NightButton kind="quiet" title="Entrar" onPress={onLogin} />
        </View>
      ) : null}
    </AuthShell>
  )
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: MIN_TOUCH, marginTop: -8 },
  footer: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 },
  muted: { color: night.muted, fontSize: 14 }
})
