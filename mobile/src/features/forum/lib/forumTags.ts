import type { ForumSettings, ForumSettingsInput, ForumTag } from '../api/forum'

export const MAX_TAGS = 20
export const TAG_NAME_MAX = 20
export const GUIDELINES_MAX = 1000

/** O post precisa de etiqueta neste fórum? (obrigatória, e o fórum tem alguma) */
export const needsTag = (settings: ForumSettings | null | undefined): boolean => Boolean(settings?.require_tag && settings.tags.length > 0)

/** As etiquetas do post, na ordem do fórum. */
export const tagsOf = (tags: ForumTag[] | undefined, ids: string[]): ForumTag[] => (tags ?? []).filter((tag) => ids.includes(tag.id))

/** Dos ids escolhidos, os que ainda existem no fórum (outra pessoa pode ter apagado a etiqueta). */
export const keepTags = (settings: ForumSettings | null | undefined, ids: string[]): string[] => tagsOf(settings?.tags, ids).map((tag) => tag.id)

/** Etiqueta em edição: `key` segura a linha na tela enquanto ela não tem id. */
export interface TagDraft {
  key: string
  id?: string
  name: string
  emoji: string
}

/** As etiquetas prontas para salvar, ou o motivo para não dar. */
export function cleanTags(drafts: TagDraft[]): { ok: true; tags: ForumSettingsInput['tags'] } | { ok: false; error: string } {
  // Sem nome, uma que já existe sairia do fórum e dos posts: para isso há o botão de remover.
  if (drafts.some((draft) => draft.id && !draft.name.trim())) return { ok: false, error: 'Dê um nome à etiqueta ou use o botão de remover.' }
  const tags = drafts.map(({ id, name, emoji }) => ({ ...(id ? { id } : {}), name: name.trim(), emoji })).filter((tag) => tag.name !== '')
  const seen = new Set<string>()
  for (const { name } of tags) {
    const key = name.toLocaleLowerCase('pt-BR')
    if (seen.has(key)) return { ok: false, error: `Há duas etiquetas com o nome "${name}".` }
    seen.add(key)
  }
  return { ok: true, tags }
}
