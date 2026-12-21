import type { MessageFavorite } from '../api/messageFavorites'
import { useFriendNicknames } from '../../personalNotes/hooks/useFriendNames'
import { favoriteOrigin } from '../lib/favoriteTarget'
import { CARD, MessageSummary, OriginLine } from './FavoriteParts'
import IconButton from '../../../shared/ui/IconButton'
import { LockIcon, StarIcon, type IconProps } from '../../../shared/ui/icons'

/** A estrela cheia: a mensagem está nas favoritas. */
const FilledStarIcon = (props: IconProps): React.JSX.Element => <StarIcon filled {...props} />

function RemoveButton({ onRemove }: { onRemove: () => void }): React.JSX.Element {
  return (
    <IconButton
      icon={FilledStarIcon}
      label="Remover das favoritas"
      size="md"
      className="text-warning"
      onClick={onRemove}
    />
  )
}

/** Favorita de sala que a pessoa não lê mais: sem conteúdo, só o aviso e o remover. */
function UnavailableItem({ onRemove }: { onRemove: () => void }): React.JSX.Element {
  return (
    <div className={CARD}>
      <span className="flex min-w-0 flex-1 items-start gap-2.5 p-1">
        <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-fg/5 text-muted">
          <LockIcon size={16} />
        </span>
        <span className="min-w-0">
          <span className="block text-ds-sm font-medium text-normal">Mensagem indisponível</span>
          <span className="block text-ds-xs text-muted">
            Você não tem mais acesso a essa conversa.
          </span>
        </span>
      </span>
      <RemoveButton onRemove={onRemove} />
    </div>
  )
}

/** Um item da lista de favoritas: abre a mensagem no chat ou sai da lista. */
export default function FavoriteItem({
  favorite,
  onOpen,
  onRemove
}: {
  favorite: MessageFavorite
  onOpen: () => void
  onRemove: () => void
}): React.JSX.Element {
  const { message } = favorite
  const nicknames = useFriendNicknames()
  if (favorite.unavailable || !message) return <UnavailableItem onRemove={onRemove} />
  return (
    <div className={`${CARD} transition hover:border-normal hover:bg-surface`}>
      <button
        type="button"
        onClick={onOpen}
        title="Ir para a mensagem"
        className="focus-ring min-w-0 flex-1 cursor-pointer rounded-md p-1 text-left"
      >
        <OriginLine origin={favoriteOrigin(favorite, nicknames)} />
        <MessageSummary message={message} />
      </button>
      <RemoveButton onRemove={onRemove} />
    </div>
  )
}
