import { useState } from 'react'
import { dropLayer, findLayer, putLayer, type PlacedLayer } from '../lib/layers'
import type { EditHistory } from './useEditHistory'

export interface Items {
  /** A peça escolhida, com o gesto em andamento. */
  selected: PlacedLayer | null
  select: (id: string | null) => void
  /** Põe a peça (nova ou mudada) na foto; `tag` junta ajustes seguidos num passo só do desfazer. */
  put: (item: PlacedLayer, tag?: string) => void
  /** Durante o gesto: mostra sem contar no desfazer. */
  preview: (item: PlacedLayer) => void
  remove: (id: string) => void
}

/** As peças por cima da foto (textos, figurinhas): escolher, mudar e apagar. */
export function useItems({ now, shown, apply, preview }: EditHistory): Items {
  const [id, select] = useState<string | null>(null)
  return {
    selected: findLayer(shown.layers, id),
    select,
    put: (item, tag) => apply((s) => ({ ...s, layers: putLayer(s.layers, item) }), tag),
    preview: (item) => preview({ ...now, layers: putLayer(now.layers, item) }),
    remove: (gone) => apply((s) => (findLayer(s.layers, gone) ? { ...s, layers: dropLayer(s.layers, gone) } : s))
  }
}
