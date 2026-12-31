import type { ComponentType } from 'react'
import IconButton from '../../../shared/ui/IconButton'
import {
  AddReactionIcon,
  CopyIcon,
  ForwardIcon,
  MoreIcon,
  PencilIcon,
  PinIcon,
  ReplyIcon,
  StarIcon,
  TrashIcon,
  type IconProps
} from '../../../shared/ui/icons'
import type { MessageMenuAction, MessageMenuItem } from '../lib/messageMenu'

const FilledStar = (props: IconProps): React.JSX.Element => <StarIcon {...props} filled />

const ICONS: Partial<Record<MessageMenuAction, ComponentType<IconProps>>> = {
  copy: CopyIcon,
  favorite: StarIcon,
  unfavorite: FilledStar,
  pin: PinIcon,
  unpin: PinIcon,
  reply: ReplyIcon,
  react: AddReactionIcon,
  edit: PencilIcon,
  forward: ForwardIcon,
  delete: TrashIcon
}

/** Os atalhos da barra completa: um botão por ação que a pessoa já tem no "Mais". */
function ShiftActions({
  items,
  onAction
}: {
  items: MessageMenuItem[]
  onAction: (action: MessageMenuAction) => void
}): React.JSX.Element {
  return (
    <>
      {items.map(({ action, label, danger }) => (
        <IconButton
          key={action}
          icon={ICONS[action] ?? MoreIcon}
          label={label}
          size="sm"
          variant={danger ? 'danger' : 'ghost'}
          className={danger ? 'text-danger! hover:text-white!' : ''}
          // Com o Shift apertado, o clique estenderia a seleção de texto até aqui.
          onMouseDown={(e) => e.preventDefault()}
          // Clique duplo: a mensagem de baixo já pode ter subido para o lugar da apagada.
          onClick={(e) => e.detail <= 1 && onAction(action)}
        />
      ))}
    </>
  )
}

export default ShiftActions
