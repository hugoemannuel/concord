import FavoritesPanel from '../components/FavoritesPanel'
import { useMessageFavoritesStore } from '../store/messageFavoritesStore'
import { StarIcon } from '../../../shared/ui/icons'

/** Tela das mensagens favoritas. */
export default function MessageFavoritesPage(): React.JSX.Element {
  const items = useMessageFavoritesStore((s) => s.items)

  return (
    <div className="flex h-full w-full flex-col overflow-hidden bg-primary text-strong backdrop-blur-2xl">
      <header className="flex h-14 shrink-0 items-center gap-3 border-b border-subtle px-4">
        <StarIcon size={20} className="text-warning" />
        <h1 className="text-ds-md font-semibold">Favoritas</h1>
        {items && items.length > 0 && (
          <span className="rounded bg-fg/10 px-1.5 py-0.5 text-ds-xs font-medium text-secondary">
            {items.length}
          </span>
        )}
      </header>
      <main className="flex-1 overflow-y-auto p-3 sm:p-4">
        <div className="mx-auto max-w-2xl">
          <FavoritesPanel />
        </div>
      </main>
    </div>
  )
}
