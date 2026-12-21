import { topicErrorText } from '../../topics/lib/topicRules'
import type { ForumSettings, ForumSettingsInput, ForumTag, PostSort } from '../api/forum'

export const MAX_TAGS = 20
export const MAX_POST_TAGS = 5
export const TAG_NAME_MAX = 20
export const GUIDELINES_MAX = 1000

export const SORTS: { value: PostSort; label: string }[] = [
  { value: 'activity', label: 'Atividade recente' },
  { value: 'created', label: 'Data de criação' }
]

export interface PostDraft {
  title: string
  content: string
  tagIds: string[]
  attachments: number
  uploading: boolean
}

/** O post precisa de etiqueta neste fórum? (obrigatória, e o fórum tem alguma) */
export const needsTag = (settings: ForumSettings | undefined): boolean =>
  Boolean(settings?.require_tag && settings.tags.length > 0)

/** Dá para publicar: título, mensagem (texto ou anexo) e a etiqueta, se o fórum pede. */
export function canPublish(draft: PostDraft, settings: ForumSettings | undefined): boolean {
  const written = draft.title.trim() !== '' && (draft.content.trim() !== '' || draft.attachments > 0)
  const tagged = !needsTag(settings) || draft.tagIds.length > 0
  return written && tagged && !draft.uploading
}

/** Marca ou desmarca a etiqueta; a sexta não entra. */
export function toggleTag(ids: string[], id: string): string[] {
  if (ids.includes(id)) return ids.filter((known) => known !== id)
  return ids.length < MAX_POST_TAGS ? [...ids, id] : ids
}

/** As etiquetas do post, na ordem do fórum. */
export const tagsOf = (settings: ForumSettings | undefined, ids: string[]): ForumTag[] =>
  (settings?.tags ?? []).filter((tag) => ids.includes(tag.id))

/** Dos ids escolhidos, os que ainda existem no fórum (outra pessoa pode ter apagado a etiqueta). */
export const keepTags = (settings: ForumSettings | undefined, ids: string[]): string[] =>
  tagsOf(settings, ids).map((tag) => tag.id)

/** Etiqueta em edição: `key` segura a linha na tela enquanto ela não tem id. */
export interface TagDraft {
  key: string
  id?: string
  name: string
  emoji: string
}

/** As etiquetas prontas para salvar, ou o motivo para não dar. */
export function cleanTags(
  drafts: TagDraft[]
): { ok: true; tags: ForumSettingsInput['tags'] } | { ok: false; error: string } {
  // Sem nome, uma que já existe sairia do fórum e dos posts: para isso há o botão de remover.
  if (drafts.some((draft) => draft.id && !draft.name.trim())) {
    return { ok: false, error: 'Dê um nome à etiqueta ou use o botão de remover.' }
  }
  const tags = drafts
    .map(({ id, name, emoji }) => ({ ...(id ? { id } : {}), name: name.trim(), emoji }))
    .filter((tag) => tag.name !== '')
  const seen = new Set<string>()
  for (const { name } of tags) {
    const key = name.toLocaleLowerCase('pt-BR')
    if (seen.has(key)) return { ok: false, error: `Há duas etiquetas com o nome "${name}".` }
    seen.add(key)
  }
  return { ok: true, tags }
}

export function replyLabel(replies: number): string {
  if (replies === 0) return 'Sem respostas'
  return `${replies.toLocaleString('pt-BR')} ${replies === 1 ? 'resposta' : 'respostas'}`
}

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

/** O servidor recusou por causa das etiquetas (apagada, ou passou a ser obrigatória). */
export const tagsRefused = (err: unknown): boolean =>
  ['tag_required', 'invalid_tags'].includes((err as { code?: string } | null)?.code ?? '')

/** Texto do erro do fórum: pelo código do servidor, senão o de tópico ou o da tela. */
export function forumErrorText(err: unknown, fallback: string): string {
  const code = (err as { code?: unknown } | null)?.code
  return (typeof code === 'string' && ERRORS[code]) || topicErrorText(err, fallback)
}
