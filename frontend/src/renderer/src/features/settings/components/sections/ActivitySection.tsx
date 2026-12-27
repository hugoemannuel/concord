import { useState } from 'react'
import { isSharing } from '../../../activity/lib/activityPrefs'
import {
  activityRows,
  filterCounts,
  previewOf,
  type ActivityFilter
} from '../../../activity/lib/activitySettingsView'
import { useActivityPrefsStore } from '../../../activity/store/activityPrefsStore'
import { usePresenceActivityStore } from '../../../activity/store/presenceActivityStore'
import { useListeningStore } from '../../../activity/store/listeningStore'
import { useNow } from '../../../../shared/hooks/useNow'
import Button from '../../../../shared/ui/Button'
import SectionHeader from '../../../../shared/ui/SectionHeader'
import Switch from '../../../../shared/ui/Switch'
import { PauseIcon, SearchIcon } from '../../../../shared/ui/icons'
import { Toggle } from '../Toggle'
import { ActivityItemRow } from './ActivityItemRow'
import { ActivityPreview } from './ActivityPreview'

const FILTERS: { id: ActivityFilter; label: string }[] = [
  { id: 'todos', label: 'Todos' },
  { id: 'jogo', label: 'Jogos' },
  { id: 'app', label: 'Apps' },
  { id: 'musica', label: 'Música' }
]

function clock(ms: number): string {
  return new Date(ms).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })
}

function sharingHint(sharing: boolean, pausedUntil: number | null): string {
  if (!sharing) return 'Desligado: ninguém vê o que você está jogando, usando ou ouvindo.'
  if (pausedUntil !== null)
    return `Pausado até ${clock(pausedUntil)}. Ninguém vê sua atividade até lá.`
  return 'Ligado: o que estiver ligado na lista abaixo aparece para os outros.'
}

/** Interruptor geral e a pausa de 1 hora. */
function SharingCard({ now }: { now: number }): React.JSX.Element {
  const sharing = useActivityPrefsStore((s) => s.sharing)
  const pausedUntil = useActivityPrefsStore((s) => s.pausedUntil)
  const { setSharing, pause, resume } = useActivityPrefsStore.getState()
  const paused = sharing && pausedUntil !== null && pausedUntil > now
  return (
    <section
      aria-label="Compartilhar atividade"
      className="flex flex-wrap items-center gap-x-4 gap-y-3 rounded-lg bg-surface px-4 py-3"
    >
      <div className="min-w-0 flex-[1_1_16rem]">
        <p className="text-ds-md font-medium text-strong">Compartilhar minha atividade</p>
        <p className="text-ds-sm text-muted">{sharingHint(sharing, paused ? pausedUntil : null)}</p>
      </div>
      {sharing && !paused && (
        <Button variant="secondary" icon={PauseIcon} onClick={pause}>
          Pausar por 1 hora
        </Button>
      )}
      {paused && <Button onClick={resume}>Retomar agora</Button>}
      <Switch checked={sharing} onChange={setSharing} label="Compartilhar minha atividade" />
    </section>
  )
}

function FilterBar({
  filter,
  onFilter,
  query,
  onQuery
}: {
  filter: ActivityFilter
  onFilter: (f: ActivityFilter) => void
  query: string
  onQuery: (q: string) => void
}): React.JSX.Element {
  const counts = filterCounts(useActivityPrefsStore())
  return (
    <div className="flex flex-wrap items-center gap-2">
      <div role="group" aria-label="Filtrar por tipo" className="flex flex-wrap gap-2">
        {FILTERS.map((f) => (
          <button
            key={f.id}
            type="button"
            aria-pressed={filter === f.id}
            onClick={() => onFilter(f.id)}
            className={`focus-ring flex min-h-9 cursor-pointer items-center gap-1.5 rounded-full border px-3 text-ds-sm transition-colors ${
              filter === f.id
                ? 'border-brand bg-brand/20 text-strong'
                : 'border-normal text-secondary hover:bg-fg/5'
            }`}
          >
            {f.label}
            <span className="text-muted">{counts[f.id]}</span>
          </button>
        ))}
      </div>
      <label className="flex min-h-9 min-w-0 flex-[1_1_11rem] items-center gap-2 rounded-lg border border-normal bg-input px-3 focus-within:border-brand">
        <SearchIcon className="h-4 w-4 shrink-0 text-muted" />
        <input
          type="search"
          value={query}
          onChange={(e) => onQuery(e.target.value)}
          placeholder="Buscar jogo ou app"
          aria-label="Buscar jogo ou app"
          className="min-w-0 flex-1 bg-transparent text-ds-sm text-strong placeholder:text-faint focus:outline-none"
        />
      </label>
    </div>
  )
}

/** Outros jogos da Steam e o que fazer com o que for reconhecido pela primeira vez. */
function ExtraOptions(): React.JSX.Element {
  const steamOthers = useActivityPrefsStore((s) => s.steamOthers)
  const newItemsShown = useActivityPrefsStore((s) => s.newItemsShown)
  const { setSteamOthers, setNewItemsShown } = useActivityPrefsStore.getState()
  return (
    <div className="mt-2 flex flex-col gap-4 border-t border-subtle pt-4">
      <Toggle
        title="Outros jogos da Steam"
        description="Jogo aberto pela Steam que não está na lista da Salinha aparece com o nome da Steam."
        checked={steamOthers}
        onChange={() => setSteamOthers(!steamOthers)}
      />
      <fieldset className="flex flex-col gap-1.5">
        <legend className="mb-1.5 text-ds-md font-medium text-strong">
          Quando a Salinha reconhecer um jogo ou app novo
        </legend>
        {[
          { shown: true, label: 'Mostrar na hora' },
          { shown: false, label: 'Deixar escondido até eu ligar' }
        ].map((o) => (
          <label
            key={o.label}
            className="flex min-h-7 cursor-pointer items-center gap-2.5 text-ds-sm text-normal"
          >
            <input
              type="radio"
              name="itens-novos"
              checked={newItemsShown === o.shown}
              onChange={() => setNewItemsShown(o.shown)}
              className="h-4 w-4 accent-brand"
            />
            {o.label}
          </label>
        ))}
      </fieldset>
    </div>
  )
}

/**
 * Configurações → Atividade (só no desktop, que é quem detecta): o que aparece
 * embaixo do nome, item a item, como cada site no PreMiD.
 */
export function ActivitySection(): React.JSX.Element {
  const prefs = useActivityPrefsStore()
  const game = usePresenceActivityStore((s) => s.detected)
  const track = useListeningStore((s) => s.detected)
  const now = useNow(30_000)
  const [filter, setFilter] = useState<ActivityFilter>('todos')
  const [query, setQuery] = useState('')
  const [open, setOpen] = useState<string | null>(null)
  const live = { game, track }
  const rows = activityRows(prefs, live, filter, query, now)
  const preview = previewOf(prefs, live, now)
  return (
    <div className="flex flex-col gap-5">
      <p className="max-w-2xl text-ds-sm text-secondary">
        Escolha o que aparece embaixo do seu nome para amigos e membros de servidores em comum. Só
        jogos e apps conhecidos são detectados, e o que você esconde aqui nem sai do seu computador.
      </p>
      <SharingCard now={now} />
      <div className="flex flex-wrap items-start gap-6">
        <section
          aria-label="Jogos e apps"
          className={`flex min-w-0 flex-[999_1_26rem] flex-col gap-3 ${isSharing(prefs, now) ? '' : 'opacity-60'}`}
        >
          <FilterBar filter={filter} onFilter={setFilter} query={query} onQuery={setQuery} />
          <SectionHeader as="h2" className="mt-2">
            Detectados neste computador
          </SectionHeader>
          <ul className="flex flex-col gap-2">
            {rows.map((row) => (
              <ActivityItemRow
                key={row.key}
                row={row}
                open={open === row.key}
                onToggleOpen={() => setOpen(open === row.key ? null : row.key)}
              />
            ))}
          </ul>
          {rows.length === 0 && Object.keys(prefs.items).length > 0 && (
            <p className="rounded-lg bg-input p-4 text-ds-sm text-muted">
              Nada com esse nome entre os jogos e apps já detectados.
            </p>
          )}
          <p className="text-ds-xs text-faint">
            Os outros jogos e apps que a Salinha reconhece entram nesta lista na primeira vez que
            você abrir cada um.
          </p>
          <ExtraOptions />
        </section>
        <ActivityPreview game={preview.game} listening={preview.listening} />
      </div>
    </div>
  )
}
