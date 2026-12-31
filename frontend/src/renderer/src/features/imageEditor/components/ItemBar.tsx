import IconButton from '../../../shared/ui/IconButton'
import { MinusIcon, PencilIcon, PlusIcon, RotateRightIcon, TrashIcon } from '../../../shared/ui/icons'
import type { Items } from '../hooks/useItems'
import { GROW, TURN } from '../lib/editorKeys'
import type { PlacedLayer } from '../lib/layers'
import { resizeItem, turnItem } from '../lib/placing'

/** Os mesmos ajustes dos gestos em botões, para a peça escolhida. */
function ItemBar({ item, items, onOpen }: { item: PlacedLayer; items: Items; onOpen: (item: PlacedLayer) => void }): React.JSX.Element {
  const adjust = (next: PlacedLayer): void => items.put(next, `botao:${item.id}`)
  return (
    <>
      {item.kind === 'text' && (
        <IconButton size="lg" icon={PencilIcon} label="Editar texto" onClick={() => onOpen(item)} />
      )}
      <IconButton size="lg" icon={MinusIcon} label="Diminuir" onClick={() => adjust(resizeItem(item, 1 / GROW))} />
      <IconButton size="lg" icon={PlusIcon} label="Aumentar" onClick={() => adjust(resizeItem(item, GROW))} />
      <IconButton size="lg" icon={RotateRightIcon} label="Girar" onClick={() => adjust(turnItem(item, TURN))} />
      <IconButton size="lg" icon={TrashIcon} label="Apagar" variant="danger" onClick={() => items.remove(item.id)} />
    </>
  )
}

export default ItemBar
