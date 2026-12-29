import { useState } from 'react'
import type { ForumSettings, ForumSort, ForumTag } from '../api/forum'

const NO_TAGS: ForumTag[] = []

/** Ordem, etiqueta e busca escolhidas na tela do fórum. */
export function useForumFilter(settings: ForumSettings | null, loaded: boolean) {
  const [chosenSort, setSort] = useState<ForumSort | null>(null)
  const [chosenTag, setTag] = useState<string | undefined>()
  const [q, setSearch] = useState('')
  const tags = settings?.tags ?? NO_TAGS
  return {
    // A ordem padrão vem dos ajustes: espera por eles (null) para não buscar a lista duas vezes.
    sort: chosenSort ?? settings?.default_sort ?? (loaded ? ('activity' as const) : null),
    tags,
    // Etiqueta apagada por outra pessoa com o filtro ligado: não há mais como desmarcar, então o filtro cai.
    tagId: tags.some((t) => t.id === chosenTag) ? chosenTag : undefined,
    q,
    setSort,
    setTag,
    setSearch
  }
}

export type ForumFilter = ReturnType<typeof useForumFilter>
