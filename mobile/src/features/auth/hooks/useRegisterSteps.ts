import { useState } from 'react'
import type { AuthResponse } from '../api/auth'
import { createAccount, enterAccount, type AuthDeps } from '../lib/authFlow'
import { validateRegisterStep, type FieldErrors, type RegisterField, type RegisterValues } from '../lib/authForms'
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

export interface RegisterSteps {
  step: Step
  values: RegisterValues
  errors: FieldErrors<RegisterField>
  failure: string | null
  loading: boolean
  created: AuthResponse | null
  flicker: number | null
  shake: boolean
  set: <K extends keyof RegisterValues>(field: K, value: RegisterValues[K]) => void
  submit: () => void
  skipBirthday: () => void
  back: () => void
  enter: () => Promise<void>
}

/**
 * Estado do cadastro em passos: valida cada passo, cria a conta no fim (a luz
 * pisca) e só entra quando a pessoa toca em "Abrir a Salinha".
 */
export function useRegisterSteps(deps: AuthDeps): RegisterSteps {
  const { flicker, play } = useFlicker()
  const { shake, trigger } = useShake()
  const [step, setStep] = useState<Step>(1)
  const [values, setValues] = useState<RegisterValues>(EMPTY)
  const [errors, setErrors] = useState<FieldErrors<RegisterField>>({})
  const [failure, setFailure] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const [created, setCreated] = useState<AuthResponse | null>(null)

  const set: RegisterSteps['set'] = (field, value) => {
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
    const outcome = await createAccount(deps, v)
    setLoading(false)
    if (outcome.kind === 'taken') return fail({ username: TAKEN, email: TAKEN }, 1)
    if (outcome.kind === 'error') {
      setFailure(outcome.message)
      return trigger()
    }
    await play()
    setCreated(outcome.tokens)
  }

  const submit = (): void => {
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

  const enter = async (): Promise<void> => {
    if (!created) return
    setLoading(true)
    const outcome = await enterAccount(deps, created)
    setLoading(false)
    if (outcome.kind === 'error') setFailure(outcome.message)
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
    submit,
    skipBirthday,
    back: () => setStep((step - 1) as Step),
    enter
  }
}
