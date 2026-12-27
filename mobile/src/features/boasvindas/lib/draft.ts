// Cópia do desktop (frontend/src/renderer/src/features/boasvindas/lib/draft.ts): aqui o id vem do newUuid.
import { newUuid } from '../../../shared/lib/uuid'
import {
  DEFAULT_EVERYONE,
  remove,
  type ChannelOverwrite,
  type Role
} from '../../servers/lib/permissions'
import type { ConfigOption, ConfigQuestion, WelcomeConfig, WelcomeConfigInput } from '../api/boasVindas'

// O rascunho da tela de configuração: criar, mexer, comparar e conferir. Sem React.

export type WelcomeDraft = WelcomeConfigInput

export function toDraft(c: WelcomeConfig): WelcomeDraft {
  const { enabled, message, channel_ids, rules, questions } = c
  return { enabled, message, channel_ids, rules, questions }
}

export const newOption = (): ConfigOption => ({ id: newUuid(), text: '', role_ids: [] })

export const newQuestion = (): ConfigQuestion => ({
  id: newUuid(),
  text: '',
  multiple: false,
  required: false,
  options: [newOption()]
})

export const replaceAt = <T,>(list: T[], index: number, item: T): T[] => list.map((x, i) => (i === index ? item : x))
export const removeAt = <T,>(list: T[], index: number): T[] => list.filter((_, i) => i !== index)

/** Troca de lugar com o vizinho de cima (-1) ou de baixo (1); na ponta, fica igual. */
export function moveAt<T>(list: T[], index: number, by: -1 | 1): T[] {
  const to = index + by
  if (to < 0 || to >= list.length) return list
  const next = [...list]
  ;[next[index], next[to]] = [next[to], next[index]]
  return next
}

export const isDirty = (saved: WelcomeDraft, draft: WelcomeDraft): boolean => JSON.stringify(saved) !== JSON.stringify(draft)

const blank = (text: string): boolean => text.trim() === ''

function questionProblem(q: ConfigQuestion): string | null {
  if (blank(q.text)) return 'Escreva o texto de cada pergunta.'
  if (q.options.length === 0) return 'Toda pergunta precisa de pelo menos uma resposta.'
  return q.options.some((o) => blank(o.text)) ? 'Escreva o texto de cada resposta.' : null
}

/** O que falta para poder salvar (null = pode). */
export function draftProblem(d: WelcomeDraft): string | null {
  if (d.enabled && blank(d.message) && d.rules.length === 0 && d.questions.length === 0) {
    return 'Escreva uma mensagem, uma regra ou uma pergunta antes de ligar.'
  }
  if (d.rules.some(blank)) return 'Escreva o texto de cada regra, ou apague a que está vazia.'
  return d.questions.map(questionProblem).find((p) => p !== null) ?? null
}

/** As regras mudaram com as boas-vindas ligadas: é preciso escolher se pede novo aceite. */
export function mustAskAgain(saved: WelcomeDraft, draft: WelcomeDraft): boolean {
  if (!saved.enabled || !draft.enabled || draft.rules.length === 0) return false
  return JSON.stringify(saved.rules) !== JSON.stringify(draft.rules)
}

const beyondMember = (perms: number): boolean => remove(perms, DEFAULT_EVERYONE) !== 0

interface RoleContext {
  channels: { overwrites?: ChannelOverwrite[] }[]
  /** Posso dar este cargo com a minha própria mão. */
  canGive: (role: Role) => boolean
}

/**
 * Os cargos que uma resposta pode dar: os que eu mesmo poderia dar e que não passam
 * do que todo membro já tem. O servidor confere de novo ao salvar e a cada resposta.
 */
export function offerableRoles(roles: Role[], { channels, canGive }: RoleContext): Role[] {
  const moderates = (role: Role): boolean =>
    channels.some((c) => c.overwrites?.some((o) => o.target_type === 'role' && o.target_id === role.id && beyondMember(o.allow)))
  return roles.filter((r) => !r.is_default && !r.is_system && canGive(r) && !beyondMember(r.permissions) && !moderates(r))
}
