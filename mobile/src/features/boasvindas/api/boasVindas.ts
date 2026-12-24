// Cópia do desktop (frontend/src/renderer/src/features/boasvindas/api/boasVindas.ts): mantenha os dois iguais.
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

export interface ConfigOption extends WelcomeOption {
  role_ids: string[]
}

export interface ConfigQuestion extends Omit<WelcomeQuestion, 'options'> {
  options: ConfigOption[]
}

/** Por que uma resposta parou de dar um cargo. */
export type RoleProblem = 'power' | 'hierarchy'

export interface WelcomeConfigInput {
  enabled: boolean
  message: string
  channel_ids: string[]
  rules: string[]
  questions: ConfigQuestion[]
}

/** O que o dono montou. */
export interface WelcomeConfig extends WelcomeConfigInput {
  rules_version: number
  /** Cargo → por que as respostas não o dão mais. */
  role_problems: Record<string, RoleProblem>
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

export function getWelcomeConfig(serverId: string): Promise<WelcomeConfig> {
  return request<WelcomeConfig>(`${url(serverId)}/config`)
}

export function saveWelcomeConfig(serverId: string, input: WelcomeConfigInput & { ask_again: boolean }): Promise<WelcomeConfig> {
  return request<WelcomeConfig>(`${url(serverId)}/config`, { method: 'PUT', body: JSON.stringify(input) })
}
