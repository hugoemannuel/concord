import { rawRequest, request } from '../../../shared/api/client'
import type { User } from '../store/authStore'

export interface AuthResponse {
  access_token: string
  refresh_token: string
}

export interface LoginInput {
  /** E-mail ou nome de usuário (com ou sem "@" na frente). */
  login: string
  /** Campo antigo; mesmo valor de login, para backends ainda não atualizados. */
  email: string
  password: string
}

export interface RegisterInput {
  username: string
  display_name: string
  email: string
  password: string
  /** Aniversário opcional (dia, mês e ano). */
  birthday_day?: number
  birthday_month?: number
  birthday_year?: number
}

const post = (body: unknown): RequestInit => ({ method: 'POST', body: JSON.stringify(body) })

export const login = (input: LoginInput): Promise<AuthResponse> => rawRequest('/auth/login', post(input))

export const register = (input: RegisterInput): Promise<AuthResponse> =>
  rawRequest('/auth/register', post(input))

export const forgotPassword = (email: string): Promise<void> =>
  rawRequest('/auth/forgot-password', post({ email }))

/** Confirma o e-mail com o código do link. */
export const verifyEmail = (token: string): Promise<void> => rawRequest('/auth/verify-email', post({ token }))

/** Cria a senha nova com o código do link; o servidor encerra todas as sessões. */
export const resetPassword = (token: string, password: string): Promise<void> => rawRequest('/auth/reset-password', post({ token, password }))

export const logout = (): Promise<void> => request('/auth/logout', { method: 'POST' })

/** Reenvia o e-mail de confirmação; sent=false quando já estava confirmado. */
export function resendVerification(): Promise<{ sent: boolean }> {
  return request<{ sent: boolean }>('/auth/resend-verification', { method: 'POST' })
}

let meInflight: Promise<User> | null = null

/** /users/me; chamadas simultâneas (login + boot) compartilham a mesma requisição. */
export function getMe(): Promise<User> {
  meInflight ??= request<User>('/users/me').finally(() => {
    meInflight = null
  })
  return meInflight
}
