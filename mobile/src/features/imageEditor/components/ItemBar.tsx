import type { Items } from '../hooks/useItems'
import { GROW, TURN } from '../lib/itemSteps'
import type { PlacedLayer } from '../lib/layers'
import { resizeItem, turnItem } from '../lib/placing'
import { ChoiceRow } from './Choice'
import { RoundButton } from './EditorTopBar'

/** Os mesmos ajustes dos gestos em botões, para a peça escolhida. */
export function ItemBar({ item, items, onOpen }: { item: PlacedLayer; items: Items; onOpen: (item: PlacedLayer) => void }) {
  const adjust = (next: PlacedLayer): void => items.put(next, `botao:${item.id}`)
  return (
    <ChoiceRow>
      {item.kind === 'text' ? <RoundButton icon="pencil" label="Editar texto" onPress={() => onOpen(item)} /> : null}
      <RoundButton icon="remove" label="Diminuir" onPress={() => adjust(resizeItem(item, 1 / GROW))} />
      <RoundButton icon="add" label="Aumentar" onPress={() => adjust(resizeItem(item, GROW))} />
      <RoundButton icon="refresh" label="Girar" onPress={() => adjust(turnItem(item, TURN))} />
      <RoundButton icon="trash" label="Apagar" onPress={() => items.remove(item.id)} />
    </ChoiceRow>
  )
}
