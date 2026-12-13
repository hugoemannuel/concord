// Cadastro sem React. Em duas etapas: cria a conta (a tela mostra "Luz acesa")
// e só entra quando a pessoa aperta "Abrir a Salinha" (com os tokens guardados,
// a rota de conta redirecionaria na hora e a tela de boas-vindas sumiria).
import type { AuthResponse, RegisterInput } from '../api/auth'
import type { User } from '../store/authStore'
import type { RegisterValues } from './authForms'
import { registerErrorMessage, statusOf } from './loginError'

export interface RegisterDeps {
  register(input: RegisterInput): Promise<AuthResponse>
  getMe(): Promise<User>
  setTokens(accessToken: string, refreshToken: string): void
  setUser(user: User): void
  openInvite(code: string): void
}

export type CreateOutcome =
  { kind: 'ok'; tokens: AuthResponse } | { kind: 'taken' } | { kind: 'error'; message: string }

export function registerInput(v: RegisterValues): RegisterInput {
  const { day, month, year } = v.birthday
  return {
    username: v.username.trim(),
    display_name: v.displayName.trim(),
    email: v.email.trim(),
    password: v.password,
    ...(day && month && year
      ? { birthday_day: day, birthday_month: month, birthday_year: year }
      : {})
  }
}

export async function createAccount(deps: RegisterDeps, v: RegisterValues): Promise<CreateOutcome> {
  try {
    return { kind: 'ok', tokens: await deps.register(registerInput(v)) }
  } catch (err) {
    // O backend não diz qual dos dois está em uso: não revela contas.
    if (statusOf(err) === 409) return { kind: 'taken' }
    return { kind: 'error', message: registerErrorMessage(err) }
  }
}

export async function enterAccount(
  deps: RegisterDeps,
  tokens: AuthResponse,
  inviteCode: string | null
): Promise<void> {
  if (inviteCode) deps.openInvite(inviteCode)
  deps.setTokens(tokens.access_token, tokens.refresh_token)
  deps.setUser(await deps.getMe())
}
