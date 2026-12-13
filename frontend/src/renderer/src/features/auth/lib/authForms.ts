import { birthdayError, type BirthdayValue } from '../../profile/lib/birthday'
import { nameCharsError } from '../../profile/lib/nameChars'
import { PASSWORD_TOO_LONG, passwordTooLong } from './password'

/**
 * Validação por campo das telas de conta (cadastro e redefinição de senha).
 * Funções puras: devolvem só os campos com erro, na mesma ordem da tela.
 */

const USERNAME_REGEX = /^[a-zA-Z0-9_]{3,32}$/
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export const MIN_PASSWORD_LENGTH = 8

export type RegisterField = 'username' | 'displayName' | 'email' | 'password' | 'birthday'

export type FieldErrors<K extends string> = Partial<Record<K, string>>

export interface RegisterValues {
  username: string
  displayName: string
  email: string
  password: string
  birthday: BirthdayValue
}

export function usernameError(value: string): string | null {
  return USERNAME_REGEX.test(value.trim())
    ? null
    : 'Use de 3 a 32 caracteres: letras, números ou _.'
}

export function displayNameError(value: string): string | null {
  const name = value.trim()
  if (!name) return 'Informe seu nome de exibição.'
  return nameCharsError(name)
    ? 'O nome de exibição não pode ter caracteres invisíveis ou de controle.'
    : null
}

export function emailError(value: string): string | null {
  return EMAIL_REGEX.test(value.trim()) ? null : 'Informe um e-mail válido.'
}

export function passwordError(value: string): string | null {
  if ([...value].length < MIN_PASSWORD_LENGTH) {
    return `A senha precisa ter pelo menos ${MIN_PASSWORD_LENGTH} caracteres.`
  }
  if (passwordTooLong(value)) return PASSWORD_TOO_LONG
  return null
}

type FieldCheck = [RegisterField, (v: RegisterValues) => string | null]

/** As verificações de cada passo do cadastro, na ordem da tela. */
const REGISTER_STEPS: Record<1 | 2 | 3, FieldCheck[]> = {
  1: [
    ['displayName', (v) => displayNameError(v.displayName)],
    ['username', (v) => usernameError(v.username)]
  ],
  2: [
    ['email', (v) => emailError(v.email)],
    ['password', (v) => passwordError(v.password)]
  ],
  3: [['birthday', (v) => birthdayError(v.birthday)]]
}

function runChecks(checks: FieldCheck[], v: RegisterValues): FieldErrors<RegisterField> {
  const errors: FieldErrors<RegisterField> = {}
  for (const [field, check] of checks) {
    const message = check(v)
    if (message) errors[field] = message
  }
  return errors
}

/** Erros de um passo do cadastro (1: você, 2: acesso, 3: aniversário). */
export function validateRegisterStep(
  step: 1 | 2 | 3,
  v: RegisterValues
): FieldErrors<RegisterField> {
  return runChecks(REGISTER_STEPS[step], v)
}

/** Todos os campos do cadastro de uma vez. */
export function validateRegister(v: RegisterValues): FieldErrors<RegisterField> {
  return runChecks([...REGISTER_STEPS[1], ...REGISTER_STEPS[2], ...REGISTER_STEPS[3]], v)
}

export type ResetField = 'password'

/** Senha nova: um campo só (o olho de mostrar a senha substitui a confirmação). */
export function validateReset(password: string): FieldErrors<ResetField> {
  const p = passwordError(password)
  return p ? { password: p } : {}
}

const STRENGTH_LABELS = ['', 'Fraca', 'Razoável', 'Boa', 'Forte']

/** Nome do nível de força (0 = vazia, sem rótulo). */
export function strengthLabel(level: number): string {
  return STRENGTH_LABELS[level] ?? ''
}

export function passwordStrength(password: string): 0 | 1 | 2 | 3 | 4 {
  if (!password) return 0
  let score = 0
  const length = [...password].length
  if (length >= MIN_PASSWORD_LENGTH) score++
  if (length >= 12) score++
  if (/[a-z]/.test(password) && /[A-Z]/.test(password)) score++
  if (/\d/.test(password) && /[^A-Za-z0-9]/.test(password)) score++
  return Math.max(1, score) as 1 | 2 | 3 | 4
}
