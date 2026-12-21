// Cópia do desktop (frontend/src/renderer/src/features/boasvindas/lib/errors.ts): mantenha os dois iguais.
import { ApiError } from '../../../shared/api/client'
import { actionErrorMessage } from '../../servers/lib/permissionErrors'

const MESSAGES: Record<string, string> = {
  rules_pending: 'As regras mudaram enquanto você respondia. Leia e aceite de novo.',
  rules_changed: 'As regras acabaram de mudar. Leia de novo antes de aceitar.',
  welcome_disabled: 'O servidor desligou as boas-vindas.',
  welcome_answer: 'As perguntas mudaram. Abra de novo e responda.',
  welcome_answer_required: 'Responda às perguntas obrigatórias.',
  welcome_empty: 'Escreva uma mensagem, uma regra ou uma pergunta antes de ligar.',
  welcome_text: 'Algum texto está vazio ou passou do tamanho.',
  welcome_limit: 'Passou do limite de regras, perguntas, respostas, canais ou cargos.',
  welcome_options: 'Toda pergunta precisa de pelo menos uma resposta.',
  welcome_role_power: 'Um dos cargos tem permissão de moderação ou administração. Tire-o das respostas.',
  welcome_role_hierarchy: 'Para pôr esse cargo numa resposta, você precisa de Gerenciar cargos e de um cargo acima dele.'
}

const codeOf = (err: unknown): string => (err instanceof ApiError && err.code) || ''

export function welcomeErrorMessage(err: unknown, fallback: string): string {
  return MESSAGES[codeOf(err)] ?? actionErrorMessage(err, fallback)
}

/** O que a tela mostra ficou velho: feche e releia antes de tentar de novo. */
export function isStaleWelcome(err: unknown): boolean {
  return ['rules_changed', 'rules_pending', 'welcome_disabled', 'welcome_answer'].includes(codeOf(err))
}
