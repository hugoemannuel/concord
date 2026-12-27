import { appAccent } from '../../../../../../shared/desktopApps'
import { gameAccent } from '../../../../../../shared/gameCatalog'
import { musicAccent } from '../../../../../../shared/musicApps'
import type { ActivityRow } from '../../../activity/lib/activitySettingsView'
import { useActivityPrefsStore } from '../../../activity/store/activityPrefsStore'
import GameIcon from '../../../activity/components/GameIcon'
import MusicIcon from '../../../activity/components/MusicIcon'
import IconButton from '../../../../shared/ui/IconButton'
import Switch from '../../../../shared/ui/Switch'
import { ChevronDownIcon } from '../../../../shared/ui/icons'

const KIND_LABEL = { jogo: 'Jogo', app: 'App', musica: 'Música' } as const
const TIME_LABEL = {
  jogo: 'Mostrar há quanto tempo estou jogando',
  app: 'Mostrar há quanto tempo estou usando',
  musica: 'Mostrar a barra de tempo da música'
} as const

function tileAccent(row: ActivityRow): string {
  if (row.kind === 'jogo') return gameAccent(row.name) ?? '#5865f2'
  if (row.kind === 'app') return appAccent(row.name) ?? '#5865f2'
  return musicAccent(row.name) ?? '#5865f2'
}

function ItemTile({ row }: { row: ActivityRow }): React.JSX.Element {
  const accent = tileAccent(row)
  return (
    <span
      aria-hidden="true"
      className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg"
      style={{ background: `${accent}2e`, color: accent }}
    >
      {row.kind === 'musica' ? (
        <MusicIcon app={row.name} className="h-5 w-5" />
      ) : (
        <GameIcon
          name={row.name}
          kind={row.kind === 'app' ? 'app' : 'game'}
          className="h-5 w-5"
        />
      )}
    </span>
  )
}

function OptionLabel({ children }: { children: React.ReactNode }): React.JSX.Element {
  return (
    <label className="flex min-h-7 cursor-pointer items-center gap-2.5 text-ds-sm text-normal">
      {children}
    </label>
  )
}

/** "O que mostrar" (música) e o tempo, abertos pela setinha do item. */
function ItemOptions({ row }: { row: ActivityRow }): React.JSX.Element {
  const setItem = useActivityPrefsStore((s) => s.setItem)
  const { item } = row
  return (
    <div className="flex flex-col gap-2.5 border-t border-subtle py-3 pr-4 pl-4 sm:pl-16">
      {row.kind === 'musica' && (
        <fieldset className="flex flex-col gap-1.5">
          <legend className="mb-1.5 text-ds-xs font-semibold text-muted uppercase">
            O que mostrar
          </legend>
          <OptionLabel>
            <input
              type="radio"
              name={`detalhes-${row.key}`}
              checked={item.showDetails}
              onChange={() => setItem(row.key, { showDetails: true })}
              className="h-4 w-4 accent-brand"
            />
            Música, artista e álbum
          </OptionLabel>
          <OptionLabel>
            <input
              type="radio"
              name={`detalhes-${row.key}`}
              checked={!item.showDetails}
              onChange={() => setItem(row.key, { showDetails: false })}
              className="h-4 w-4 accent-brand"
            />
            Só “Ouvindo {row.name}”
          </OptionLabel>
        </fieldset>
      )}
      <OptionLabel>
        <input
          type="checkbox"
          checked={item.showTime}
          onChange={() => setItem(row.key, { showTime: !item.showTime })}
          className="h-4 w-4 accent-brand"
        />
        {TIME_LABEL[row.kind]}
      </OptionLabel>
    </div>
  )
}

/** Um jogo ou app já visto neste computador: liga/desliga e as opções dele. */
export function ActivityItemRow({
  row,
  open,
  onToggleOpen
}: {
  row: ActivityRow
  open: boolean
  onToggleOpen: () => void
}): React.JSX.Element {
  const setItem = useActivityPrefsStore((s) => s.setItem)
  const { item } = row
  return (
    <li className="overflow-hidden rounded-lg bg-surface">
      <div className="flex items-center gap-3 py-2 pr-2 pl-3">
        <ItemTile row={row} />
        <div className={`min-w-0 flex-1 ${item.on ? '' : 'opacity-60'}`}>
          <p className="flex min-w-0 items-center gap-2">
            <span className="truncate text-ds-md font-medium text-strong">{row.name}</span>
            <span className="shrink-0 rounded bg-fg/10 px-1.5 text-ds-xs text-secondary">
              {KIND_LABEL[row.kind]}
            </span>
          </p>
          <p className="flex min-w-0 items-center gap-1.5 text-ds-sm text-muted">
            {row.live && item.on && (
              <span aria-hidden="true" className="h-2 w-2 shrink-0 rounded-full bg-success" />
            )}
            <span className="truncate">{row.status}</span>
          </p>
        </div>
        <IconButton
          icon={ChevronDownIcon}
          label={`Opções de ${row.name}`}
          aria-expanded={open}
          onClick={onToggleOpen}
          className={`shrink-0 transition-transform ${open ? 'rotate-180' : ''}`}
        />
        <Switch
          checked={item.on}
          onChange={(on) => setItem(row.key, { on })}
          label={`Mostrar ${row.name}`}
        />
      </div>
      {open && <ItemOptions row={row} />}
    </li>
  )
}
