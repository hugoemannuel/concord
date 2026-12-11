import Button from '../../../shared/ui/Button'
import { useApoioStore } from '../../apoio/store/apoioStore'
import { useBadgeStore } from '../store/badgeStore'

export function CoracaoWinnersLinkView({ category, onOpen }: { category: string; onOpen(): void }): React.JSX.Element | null {
  if (category !== 'coracao') return null
  return (
    <Button variant="secondary" size="sm" className="mt-3" onClick={onOpen}>
      Ver os 10
    </Button>
  )
}

/** Na Coração da Salinha, abre o ranking da campanha (o top 10 final depois de fechar). */
function CoracaoWinnersLink({ category }: { category: string }): React.JSX.Element | null {
  const open = async (): Promise<void> => {
    useBadgeStore.getState().closeModal()
    const store = useApoioStore.getState()
    await store.load()
    store.show()
  }
  return <CoracaoWinnersLinkView category={category} onOpen={() => void open()} />
}

export default CoracaoWinnersLink
