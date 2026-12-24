import { useEffect, useState } from 'react'
import Button from '../../../../shared/ui/Button'
import { SearchField } from '../../../../shared/ui/SearchField'
import { PersonListSkeleton } from '../../../../shared/ui/skeleton/layouts'
import { listDirectory, type PublicBot } from '../../api/bots'
import { useLoad } from '../../hooks/useLoad'
import { useAddBotStore } from '../../store/addBotStore'
import BotHeading from '../BotHeading'
import LoadGate from '../LoadGate'

const SEARCH_DELAY_MS = 300

/** O texto depois que a pessoa para de digitar. */
function useSettled(text: string): string {
  const [settled, setSettled] = useState(text)
  useEffect(() => {
    const timer = setTimeout(() => setSettled(text), SEARCH_DELAY_MS)
    return () => clearTimeout(timer)
  }, [text])
  return settled
}

function DirectoryCard({ bot, serverId }: { bot: PublicBot; serverId?: string }): React.JSX.Element {
  return (
    <li className="flex min-w-0 flex-col gap-3 rounded-lg border border-subtle bg-surface p-3">
      <BotHeading bot={bot} />
      <p className="line-clamp-3 break-words text-ds-sm text-normal">{bot.description}</p>
      <Button
        size="sm"
        className="mt-auto self-start max-sm:min-h-10"
        onClick={() => useAddBotStore.getState().open(bot.id, serverId)}
      >
        Adicionar
      </Button>
    </li>
  )
}

/** A vitrine: bots que o time da Salinha conferiu, com busca. */
export default function BotDirectory({ serverId }: { serverId?: string }): React.JSX.Element {
  const [query, setQuery] = useState('')
  const wanted = useSettled(query.trim())
  const bots = useLoad(`busca:${wanted}`, () => listDirectory(wanted))
  return (
    <div className="flex flex-col gap-4">
      <p className="text-ds-sm text-secondary">O time da Salinha conferiu cada um destes.</p>
      <SearchField value={query} onChange={setQuery} placeholder="Buscar bots" />
      <LoadGate
        state={bots}
        failedText="Não foi possível carregar a vitrine."
        skeleton={<PersonListSkeleton count={3} actions={0} />}
      >
        {(list) =>
          list.length === 0 ? (
            <p className="rounded-lg border border-subtle px-4 py-6 text-center text-ds-sm text-muted">
              {wanted ? 'Nenhum bot com esse nome.' : 'Ainda não há bots na vitrine. O seu pode ser o primeiro.'}
            </p>
          ) : (
            <ul className="grid grid-cols-1 gap-3 md:grid-cols-2">
              {list.map((b) => (
                <DirectoryCard key={b.id} bot={b} serverId={serverId} />
              ))}
            </ul>
          )
        }
      </LoadGate>
    </div>
  )
}
