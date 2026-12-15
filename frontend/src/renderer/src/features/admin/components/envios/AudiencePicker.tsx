import Avatar from '../../../../shared/ui/Avatar'
import CloseButton from '../../../../shared/ui/CloseButton'
import Input from '../../../../shared/ui/Input'
import Spinner from '../../../../shared/ui/Spinner'
import type { ComunicadoAccount } from '../../api/envios/comunicados'
import type { AccountSearch } from '../../hooks/envios/useAccountSearch'
import type { ComunicadoAudience } from '../../lib/envios/comunicado'

interface AudiencePickerProps {
  audience: ComunicadoAudience
  /** Quantas contas "todas" alcança; null enquanto carrega. */
  accounts: number | null
  picked: ComunicadoAccount[]
  search: AccountSearch
  onAudience(a: ComunicadoAudience): void
  onPick(a: ComunicadoAccount): void
  onUnpick(id: string): void
}

const OPTION =
  'flex min-h-10 cursor-pointer items-center gap-3 rounded-lg border px-3 py-2 focus-within:ring-2 focus-within:ring-brand'

function Option({
  value,
  current,
  label,
  onAudience
}: {
  value: ComunicadoAudience
  current: ComunicadoAudience
  label: string
  onAudience(a: ComunicadoAudience): void
}): React.JSX.Element {
  const selected = value === current
  return (
    <label className={`${OPTION} ${selected ? 'border-brand bg-brand/10' : 'border-subtle bg-fg/5'}`}>
      <input
        type="radio"
        name="comunicado-audience"
        value={value}
        checked={selected}
        onChange={() => onAudience(value)}
        className="size-4 shrink-0 cursor-pointer accent-brand"
      />
      <span className="text-ds-sm font-medium text-strong">{label}</span>
    </label>
  )
}

function AccountRow({ account, onPick }: { account: ComunicadoAccount; onPick(a: ComunicadoAccount): void }): React.JSX.Element {
  return (
    <li>
      <button
        type="button"
        className="focus-ring-inset flex min-h-10 w-full items-center gap-3 rounded-md px-2 py-1.5 text-left hover:bg-fg/5"
        onClick={() => onPick(account)}
      >
        <Avatar userId={account.id} name={account.display_name || account.username} avatarUrl={account.avatar_url} size={28} />
        <span className="min-w-0">
          <span className="block truncate text-ds-sm font-medium text-strong">{account.display_name || account.username}</span>
          <span className="block truncate text-ds-xs text-muted">@{account.username}</span>
        </span>
      </button>
    </li>
  )
}

function PeoplePicker({ picked, search, onPick, onUnpick }: Omit<AudiencePickerProps, 'audience' | 'accounts' | 'onAudience'>): React.JSX.Element {
  const found = search.results.filter((a) => !picked.some((p) => p.id === a.id))
  return (
    <div className="flex flex-col gap-3">
      {picked.length > 0 && (
        <ul className="flex flex-wrap gap-2" aria-label="Pessoas escolhidas">
          {picked.map((a) => (
            <li key={a.id} className="flex items-center gap-1 rounded-full bg-fg/10 py-0.5 pl-3 pr-1 text-ds-sm text-strong">
              <span className="max-w-40 truncate">{a.display_name || a.username}</span>
              <CloseButton size="xs" label={`Tirar ${a.display_name || a.username}`} onClick={() => onUnpick(a.id)} />
            </li>
          ))}
        </ul>
      )}
      <Input
        label="Buscar pessoa"
        type="search"
        placeholder="Nome ou usuário"
        value={search.query}
        onChange={(e) => search.setQuery(e.target.value)}
      />
      {search.loading && <Spinner className="size-5 self-center" />}
      {!search.loading && found.length > 0 && (
        <ul className="flex max-h-60 flex-col overflow-y-auto rounded-lg border border-subtle p-1" aria-label="Resultados da busca">
          {found.map((a) => (
            <AccountRow key={a.id} account={a} onPick={onPick} />
          ))}
        </ul>
      )}
    </div>
  )
}

/** Para quem vai: todas as contas ou algumas pessoas escolhidas pela busca. */
function AudiencePicker(props: AudiencePickerProps): React.JSX.Element {
  const { audience, accounts, onAudience } = props
  const all = accounts === null ? 'Todas as contas' : `Todas as contas (${accounts})`
  return (
    <fieldset className="flex flex-col gap-3">
      <legend className="mb-1.5 text-ds-sm font-medium text-secondary">3. Para quem</legend>
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        <Option value="all" current={audience} label={all} onAudience={onAudience} />
        <Option value="list" current={audience} label="Algumas pessoas" onAudience={onAudience} />
      </div>
      {audience === 'list' && <PeoplePicker {...props} />}
    </fieldset>
  )
}

export default AudiencePicker
