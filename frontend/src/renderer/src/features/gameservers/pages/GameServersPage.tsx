import { copyText } from '../../../shared/lib/clipboard'
import SectionHeader from '../../../shared/ui/SectionHeader'
import { GamepadIcon } from '../../../shared/ui/icons'
import type { GameSuggestionsView } from '../api/gameSuggestions'
import GameServerCard from '../components/GameServerCard'
import GameSuggestionBox from '../components/GameSuggestionBox'
import GameSuggestionsList from '../components/GameSuggestionsList'
import { useGameSuggestionsList } from '../hooks/useGameSuggestionsList'
import { GAME_SERVERS } from '../lib/gameServers'

interface ViewProps {
  /** null enquanto carrega; a seção do time só aparece com can_view. */
  suggestions: GameSuggestionsView | null
  onCopy(address: string): void
}

export function GameServersPageView({ suggestions, onCopy }: ViewProps): React.JSX.Element {
  return (
    <div className="flex h-full w-full flex-col overflow-hidden bg-primary text-strong">
      <header className="flex h-14 shrink-0 items-center gap-3 border-b border-subtle px-4">
        <GamepadIcon className="size-6 text-brand" />
        <h1 className="text-ds-md font-bold text-strong">Servidores de Jogos</h1>
      </header>
      <main className="flex-1 overflow-y-auto p-4 sm:p-6">
        <div className="mx-auto flex max-w-4xl flex-col gap-6">
          <p className="text-ds-sm text-muted">
            Servidores da Salinha para jogar com a galera. Copie o endereço e entre pelo jogo.
          </p>
          <ul className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {GAME_SERVERS.map((server) => (
              <li key={server.id} className="min-w-0">
                <GameServerCard server={server} onCopy={onCopy} />
              </li>
            ))}
          </ul>
          <section className="rounded-xl border border-subtle bg-surface p-4 sm:p-5">
            <GameSuggestionBox />
          </section>
          {suggestions?.can_view && (
            <section className="flex flex-col gap-3">
              <SectionHeader as="h2">Sugestões recebidas</SectionHeader>
              <GameSuggestionsList list={suggestions.suggestions} />
            </section>
          )}
        </div>
      </main>
    </div>
  )
}

/** Tela dos servidores de jogos da Salinha (no hub de Melhorias). */
function GameServersPage(): React.JSX.Element {
  const suggestions = useGameSuggestionsList()
  return <GameServersPageView suggestions={suggestions} onCopy={(address) => void copyText(address)} />
}

export default GameServersPage
