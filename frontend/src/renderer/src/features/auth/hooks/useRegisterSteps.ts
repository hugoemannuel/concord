import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import type { StepProps } from '../components/RegisterSteps'
import { register, type AuthResponse } from '../api/auth'
import {
  validateRegisterStep,
  type FieldErrors,
  type RegisterField,
  type RegisterValues
} from '../lib/authForms'
import { createAccount, enterAccount, type RegisterDeps } from '../lib/registerFlow'
import { getMe } from '../../profile/api/users'
import { useAuthStore } from '../store/authStore'
import { useInviteLinkStore } from '../../servers/store/inviteLinkStore'
import { useFlicker, useShake } from './useAuthScene'

export type Step = 1 | 2 | 3

const EMPTY: RegisterValues = {
  username: '',
  displayName: '',
  email: '',
  password: '',
  birthday: { day: null, month: null, year: null }
}

const TAKEN = 'Nome de usuário ou e-mail já em uso.'

const registerDeps = (): RegisterDeps => ({
  register,
  getMe,
  setTokens: useAuthStore.getState().setTokens,
  setUser: useAuthStore.getState().setUser,
  openInvite: (code) => useInviteLinkStore.getState().open(code)
})

/** Erros do 409 (sem dizer qual dos dois) voltam ao passo 1. */
function takenErrors(): FieldErrors<RegisterField> {
  return { username: TAKEN, email: TAKEN }
}

export interface RegisterSteps {
  step: Step
  values: RegisterValues
  errors: FieldErrors<RegisterField>
  failure: string | null
  loading: boolean
  created: AuthResponse | null
  flicker: number | null
  shake: boolean
  set: StepProps['set']
  handleSubmit: (e: React.FormEvent) => void
  skipBirthday: () => void
  back: () => void
  enter: () => void
}

/**
 * Estado do cadastro em passos: valida cada passo, cria a conta no fim (a luz
 * pisca) e só entra quando a pessoa aperta "Abrir a Salinha" (e aí vai para returnTo).
 */
export function useRegisterSteps(inviteCode: string | null, returnTo: string): RegisterSteps {
  const navigate = useNavigate()
  const { flicker, play } = useFlicker()
  const { shake, trigger } = useShake()

  const [step, setStep] = useState<Step>(1)
  const [values, setValues] = useState<RegisterValues>(EMPTY)
  const [errors, setErrors] = useState<FieldErrors<RegisterField>>({})
  const [failure, setFailure] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const [created, setCreated] = useState<AuthResponse | null>(null)

  const set: StepProps['set'] = (field, value) => {
    setValues((prev) => ({ ...prev, [field]: value }))
    setErrors((prev) => ({ ...prev, [field]: undefined }))
  }

  const fail = (found: FieldErrors<RegisterField>, backTo: Step = step): void => {
    setErrors(found)
    setStep(backTo)
    trigger()
  }

  const create = async (v: RegisterValues): Promise<void> => {
    setLoading(true)
    const outcome = await createAccount(registerDeps(), v)
    setLoading(false)
    if (outcome.kind === 'taken') return fail(takenErrors(), 1)
    if (outcome.kind === 'error') {
      setFailure(outcome.message)
      return trigger()
    }
    await play()
    setCreated(outcome.tokens)
  }

  const handleSubmit = (e: React.FormEvent): void => {
    e.preventDefault()
    setFailure(null)
    const found = validateRegisterStep(step, values)
    if (Object.keys(found).length > 0) return fail(found)
    if (step < 3) return setStep((step + 1) as Step)
    void create(values)
  }

  const skipBirthday = (): void => {
    const v = { ...values, birthday: EMPTY.birthday }
    setValues(v)
    void create(v)
  }

  const enter = async (tokens: AuthResponse): Promise<void> => {
    setLoading(true)
    await enterAccount(registerDeps(), tokens, inviteCode)
    void navigate(returnTo, { replace: true })
  }

  return {
    step,
    values,
    errors,
    failure,
    loading,
    created,
    flicker,
    shake,
    set,
    handleSubmit,
    skipBirthday,
    back: () => setStep((step - 1) as Step),
    enter: () => {
      if (created) void enter(created)
    }
  }
}
