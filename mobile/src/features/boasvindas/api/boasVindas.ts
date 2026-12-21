// Adaptado do desktop (frontend/src/renderer/src/features/boasvindas/api/boasVindas.ts): sem a configuração, que fica no computador.
import { request } from '../../../shared/api/client'

// Boas-vindas guiadas do servidor (backend/internal/boasvindas, ADR 0119).

export interface WelcomeOption {
  id: string
  text: string
}

export interface WelcomeQuestion {
  id: string
  text: string
  multiple: boolean
  required: boolean
  options: WelcomeOption[]
}

/** Pergunta → respostas escolhidas. */
export type WelcomeAnswers = Record<string, string[]>

/** O que eu vejo das boas-vindas do servidor e onde parei. */
export interface WelcomeView {
  enabled: boolean
  /** Falta alguma coisa: a tela abre sozinha. */
  show: boolean
  /** Sem aceitar as regras, só dá para ler. */
  rules_pending: boolean
  completed: boolean
  message: string
  channel_ids: string[]
  rules: string[]
  rules_version: number
  questions: WelcomeQuestion[]
  answers: WelcomeAnswers
}

const url = (serverId: string): string => `/servers/${serverId}/boas-vindas`

export function getWelcome(serverId: string): Promise<WelcomeView> {
  return request<WelcomeView>(url(serverId))
}

export function acceptRules(serverId: string, version: number): Promise<WelcomeView> {
  return request<WelcomeView>(`${url(serverId)}/regras`, { method: 'POST', body: JSON.stringify({ version }) })
}

/** `done`: terminei (cobra as obrigatórias); sem ele, só guarda onde parei. */
export function sendAnswers(serverId: string, answers: WelcomeAnswers, done: boolean): Promise<WelcomeView> {
  return request<WelcomeView>(`${url(serverId)}/respostas`, { method: 'PUT', body: JSON.stringify({ answers, done }) })
}
