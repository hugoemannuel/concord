import type { ForumSettings, ForumTag } from '../api/forum'

/** O post precisa de etiqueta neste fórum? (obrigatória, e o fórum tem alguma) */
export const needsTag = (settings: ForumSettings | null | undefined): boolean => Boolean(settings?.require_tag && settings.tags.length > 0)

/** As etiquetas do post, na ordem do fórum. */
export const tagsOf = (tags: ForumTag[] | undefined, ids: string[]): ForumTag[] => (tags ?? []).filter((tag) => ids.includes(tag.id))

/** Dos ids escolhidos, os que ainda existem no fórum (outra pessoa pode ter apagado a etiqueta). */
export const keepTags = (settings: ForumSettings | null | undefined, ids: string[]): string[] => tagsOf(settings?.tags, ids).map((tag) => tag.id)
