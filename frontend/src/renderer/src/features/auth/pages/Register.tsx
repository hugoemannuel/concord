import { useLocation } from 'react-router-dom'
import AuthLayout from '../components/AuthLayout'
import { AuthBanner } from '../components/AuthParts'
import InviteCard from '../components/InviteCard'
import {
  RegisterActions,
  RegisterDone,
  RegisterHeader,
  StepAccess,
  StepBirthday,
  StepYou
} from '../components/RegisterSteps'
import type { RegisterValues } from '../lib/authForms'
import { AUTH_NOTES, filledFraction, lampLevel, type AuthScreen } from '../lib/authScene'
import { authPathFromSearch, returnPathFromSearch } from '../lib/authReturn'
import { useInvitePreview } from '../hooks/useAuthScene'
import { useRegisterSteps, type Step } from '../hooks/useRegisterSteps'
import { inviteCodeFromSearch } from '../../servers/lib/inviteLink'

const SCREEN: Record<Step, AuthScreen> = { 1: 'cad1', 2: 'cad2', 3: 'cad3' }
const STEP_FORMS = { 1: StepYou, 2: StepAccess, 3: StepBirthday }

/** Campos que acendem a luminária em cada passo (o aniversário é opcional). */
const LIT_BY: Record<Step, (v: RegisterValues) => string[]> = {
  1: (v) => [v.displayName, v.username],
  2: (v) => [v.email, v.password],
  3: () => []
}

function Register(): React.JSX.Element {
  // Veio de um link de convite: depois de criar a conta, abre a confirmação.
  const { search } = useLocation()
  const inviteCode = inviteCodeFromSearch(search)
  const invite = useInvitePreview(inviteCode)
  const r = useRegisterSteps(inviteCode, returnPathFromSearch(search) ?? '/')

  if (r.created) {
    return (
      <AuthLayout light={1} note={AUTH_NOTES.pronto}>
        <RegisterDone
          name={r.values.displayName}
          email={r.values.email}
          inviteName={invite?.name ?? null}
          entering={r.loading}
          onEnter={r.enter}
        />
      </AuthLayout>
    )
  }

  const Form = STEP_FORMS[r.step]
  const loginPath = authPathFromSearch('/login', search)
  const light =
    r.flicker ??
    lampLevel(SCREEN[r.step], filledFraction(LIT_BY[r.step](r.values)), r.failure !== null)

  return (
    <AuthLayout light={light} shake={r.shake} note={AUTH_NOTES[SCREEN[r.step]]}>
      <form
        key={r.step}
        className="auth-screen flex flex-1 flex-col gap-4"
        onSubmit={r.handleSubmit}
        noValidate
      >
        <RegisterHeader step={r.step} loginPath={loginPath} onBack={r.back} />
        {invite && r.step === 1 && <InviteCard preview={invite} />}
        <Form values={r.values} errors={r.errors} set={r.set} />
        {r.failure && <AuthBanner tone="error">{r.failure}</AuthBanner>}
        <RegisterActions
          step={r.step}
          loading={r.loading}
          loginPath={loginPath}
          onSkip={r.skipBirthday}
        />
      </form>
    </AuthLayout>
  )
}

export default Register
