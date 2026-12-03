import Avatar from '../../../shared/ui/Avatar'
import Input from '../../../shared/ui/Input'
import { filterPeople } from '../../friends/lib/personFilter'
import { friendName } from '../lib/transferir'

export interface FriendOption {
  id: string
  username: string
  display_name: string
  avatar_url?: string | null
}

interface Props {
  friends: FriendOption[]
  query: string
  onQuery(query: string): void
  onPick(friend: FriendOption): void
}

/** "Escolha um amigo": busca pelo nome e a lista (toque ou Enter escolhe). */
function AmigoList({ friends, query, onQuery, onPick }: Props): React.JSX.Element {
  const list = filterPeople(friends, query)
  return (
    <div className="flex flex-col gap-2">
      <Input
        label="Escolha um amigo"
        placeholder="Buscar"
        value={query}
        onChange={(e) => onQuery(e.target.value)}
      />
      {list.length === 0 ? (
        <p className="py-2 text-ds-sm text-muted">Nenhum amigo encontrado.</p>
      ) : (
        <ul className="max-h-60 overflow-y-auto rounded-lg bg-fg/5">
          {list.map((f) => (
            <li key={f.id}>
              <button
                type="button"
                onClick={() => onPick(f)}
                className="focus-ring-inset flex min-h-11 w-full cursor-pointer items-center gap-3 rounded-lg px-3 py-2 text-left transition-colors hover:bg-fg/10"
              >
                <Avatar userId={f.id} name={friendName(f)} avatarUrl={f.avatar_url} size={32} />
                <span className="min-w-0 truncate text-ds-sm font-medium text-strong">
                  {friendName(f)}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

export default AmigoList
