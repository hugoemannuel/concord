import { useEffect, useState } from 'react'
import Avatar from '../../../shared/ui/Avatar'
import Button from '../../../shared/ui/Button'
import { useFriendStore } from '../../friends/store/friendStore'
import { friendName, type PickedFriend } from '../lib/transferir'
import AmigoList from './AmigoList'

interface Props {
  selected: PickedFriend | null
  onPick(friend: PickedFriend | null): void
}

/** Seletor de amigo (a lista de features/friends): escolhido, mostra o nome e "Trocar". */
function AmigoPicker({ selected, onPick }: Props): React.JSX.Element {
  const friends = useFriendStore((s) => s.friends)
  const [query, setQuery] = useState('')

  // Quem abre as Configurações direto pode não ter a lista carregada ainda.
  useEffect(() => {
    const s = useFriendStore.getState()
    if (!s.loaded && !s.loading) void s.loadAll()
  }, [])

  if (selected) {
    const f = friends.find((x) => x.id === selected.id)
    return (
      <div className="flex items-center gap-3 rounded-lg bg-fg/5 px-3 py-2">
        <Avatar userId={selected.id} name={selected.name} avatarUrl={f?.avatar_url} size={32} />
        <span className="min-w-0 flex-1 truncate text-ds-sm font-medium text-strong">
          {selected.name}
        </span>
        <Button variant="ghost" size="sm" onClick={() => onPick(null)}>
          Trocar
        </Button>
      </div>
    )
  }
  return (
    <AmigoList
      friends={friends}
      query={query}
      onQuery={setQuery}
      onPick={(f) => onPick({ id: f.id, name: friendName(f) })}
    />
  )
}

export default AmigoPicker
