import { findLayer, type Layer, type PlacedLayer } from './layers'

/** O que um toque parado faz: escolher a peça, abrir o texto (já escolhida) ou apagar (no X). */
export type TapEffect = 'select' | 'open' | 'remove'

export interface Hit {
  item: PlacedLayer
  /** Pegou a alça de aumentar e girar. */
  grip: boolean
  tap: TapEffect
}

function tapEffect(target: Element, selected: boolean): TapEffect {
  // Em peça pequena o dedo cai no X sem querer: arrastar dali ainda move, só o toque parado apaga.
  if (target.closest('[data-remove]')) return 'remove'
  return selected ? 'open' : 'select'
}

/** A peça embaixo do ponteiro (as áreas delas têm `data-item`), ou null. */
export function grabItem(target: Element, layers: Layer[], selectedId: string | undefined): Hit | null {
  const id = target.closest<HTMLElement>('[data-item]')?.dataset.item ?? null
  const item = findLayer(layers, id)
  if (!item) return null
  return { item, grip: target.closest('[data-grip]') !== null, tap: tapEffect(target, item.id === selectedId) }
}
