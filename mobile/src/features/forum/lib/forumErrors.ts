import { ApiError } from '../../../shared/api/client'
import { topicErrorMessage } from '../../topics/lib/topicTexts'

const ERRORS: Record<string, string> = {
  tag_required: 'Escolha pelo menos uma etiqueta.',
  invalid_tags: 'Uma das etiquetas não existe mais. Escolha de novo.',
  content_required: 'Escreva uma mensagem ou anexe um arquivo.',
  content_too_long: 'A mensagem passou do limite de caracteres.',
  invalid_name: 'O título precisa ter de 1 a 100 caracteres.',
  invalid_attachment: 'Um dos anexos expirou. Remova e envie de novo.',
  invalid_forum_settings: 'Confira os ajustes: até 20 etiquetas, com nomes diferentes de até 20 caracteres.',
  too_many_topics: 'Você criou muitos posts em pouco tempo. Espere um pouco e tente de novo.'
}

const codeOf = (err: unknown): string => (err instanceof ApiError ? (err.code ?? '') : '')

/** O servidor recusou por causa das etiquetas (apagada, ou passou a ser obrigatória). */
export const tagsRefused = (err: unknown): boolean => ['tag_required', 'invalid_tags'].includes(codeOf(err))

/** Texto do erro do fórum: pelo código do servidor, senão o de tópico ou o da tela. */
export const forumErrorMessage = (err: unknown, fallback: string): string => ERRORS[codeOf(err)] ?? topicErrorMessage(err, fallback)
