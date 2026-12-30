import { request } from '../../../shared/api/client'
import type { Punishment } from '../../auth/lib/punishment'

// Punição direta pelo perfil, sem denúncia (backend: moderacao.Direct, ADR 0160).

export interface ModerationAccess {
  /** Do time ou moderador global: suspende, bane e reativa. */
  can_punish: boolean
  /** Do time: dá e tira o papel de moderador global. */
  can_grant: boolean
}

export interface DirectStatus {
  moderator: boolean
  suspended: boolean
  punishment: Punishment | null
  /** Código do motivo de não dar para agir sobre a conta (vazio = dá). */
  blocked: string
}

const BASE = '/salinha/moderation'
const user = (id: string, action = ''): string => `${BASE}/users/${encodeURIComponent(id)}${action}`
const post = (path: string, body: unknown = {}): Promise<void> =>
  request<void>(path, { method: 'POST', body: JSON.stringify(body) })

export const fetchModerationAccess = (): Promise<ModerationAccess> => request<ModerationAccess>(`${BASE}/access`)
export const fetchDirectStatus = (userId: string): Promise<DirectStatus> => request<DirectStatus>(user(userId))
export const suspendUser = (userId: string, minutes: number, reason: string): Promise<void> =>
  post(user(userId, '/suspend'), { minutes, reason })
export const banUser = (userId: string, reason: string): Promise<void> => post(user(userId, '/ban'), { reason })
export const reactivateUser = (userId: string): Promise<void> => post(user(userId, '/reactivate'))
