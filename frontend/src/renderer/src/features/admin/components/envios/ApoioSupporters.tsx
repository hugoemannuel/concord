import Avatar from '../../../../shared/ui/Avatar'
import { ChevronDownIcon, ChevronUpIcon, EyeOffIcon } from '../../../../shared/ui/icons'
import type { ApoioSupporter } from '../../api/envios/apoio'
import { supporterName, type ApoioSort, type ApoioSortKey } from '../../lib/envios/apoio'
import { formatBRL } from '../../../apoio/lib/apoio'

const SORTS: { key: ApoioSortKey; label: string }[] = [
  { key: 'position', label: 'Posição' },
  { key: 'total', label: 'Valor' },
  { key: 'last', label: 'Data' },
  { key: 'name', label: 'Nome' }
]

const day = (iso: string): string => new Date(iso).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric' })

/** Ordenar: um botão por coluna; o ativo mostra o sentido. */
export function SortBar({ sort, onSort }: { sort: ApoioSort; onSort(key: ApoioSortKey): void }): React.JSX.Element {
  return (
    <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Ordenar por">
      {SORTS.map(({ key, label }) => {
        const active = sort.key === key
        const Arrow = sort.desc ? ChevronDownIcon : ChevronUpIcon
        return (
          <button
            key={key}
            type="button"
            aria-pressed={active}
            className={`focus-ring flex min-h-10 items-center gap-1 rounded-md px-3 text-ds-sm font-medium ${
              active ? 'bg-brand/15 text-brand' : 'bg-fg/5 text-secondary hover:bg-fg/10'
            }`}
            onClick={() => onSort(key)}
          >
            {label}
            {active && <Arrow size={16} aria-hidden />}
            {active && <span className="sr-only">{sort.desc ? '(do maior para o menor)' : '(do menor para o maior)'}</span>}
          </button>
        )
      })}
    </div>
  )
}

function Row({ s }: { s: ApoioSupporter }): React.JSX.Element {
  const name = supporterName(s)
  return (
    <li className="flex items-center gap-3 rounded-lg border border-subtle bg-surface px-3 py-2.5">
      <span className="w-8 shrink-0 text-center text-ds-sm font-bold text-secondary">{s.position}º</span>
      <Avatar userId={s.user_id} name={name} avatarUrl={s.avatar_url} size={32} />
      <div className="min-w-0 flex-1">
        <p className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
          <span className="truncate text-ds-sm font-semibold text-strong">{name}</span>
          {s.hidden && (
            <span className="flex items-center gap-1 rounded-full bg-fg/10 px-2 py-0.5 text-ds-xs font-semibold text-muted">
              <EyeOffIcon size={12} aria-hidden /> Oculto no top 10
            </span>
          )}
        </p>
        <p className="flex flex-wrap gap-x-1 text-ds-xs text-muted">
          <span className="max-w-full truncate">@{s.username}</span>
          <span>· {s.donations === 1 ? '1 Pix' : `${s.donations} Pix`}</span>
          <span>· último em {day(s.last_at)}</span>
        </p>
      </div>
      <span className="shrink-0 text-ds-sm font-semibold text-strong">{formatBRL(s.total_cents)}</span>
    </li>
  )
}

/** Os apoiadores já filtrados e ordenados. */
function ApoioSupporters({ list }: { list: ApoioSupporter[] }): React.JSX.Element {
  if (list.length === 0) return <p className="text-ds-sm text-muted">Ninguém encontrado.</p>
  return (
    <ol className="flex flex-col gap-2">
      {list.map((s) => (
        <Row key={s.user_id} s={s} />
      ))}
    </ol>
  )
}

export default ApoioSupporters
