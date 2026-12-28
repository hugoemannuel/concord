import { useState } from 'react'
import Avatar from '../../../shared/ui/Avatar'
import Button from '../../../shared/ui/Button'
import Input from '../../../shared/ui/Input'
import ServerIcon from '../../../shared/ui/ServerIcon'
import type { AvisoTargetType } from '../api/avisos'
import type { AvisoTarget } from '../lib/avisos'
import { useTargetSearch, type TargetOption } from '../hooks/useTargetSearch'

interface AvisoTargetPickerProps {
  target: AvisoTarget
  onChange(target: AvisoTarget): void
}

const SCOPES: ReadonlyArray<{ type: AvisoTargetType; label: string }> = [
  { type: 'todos', label: 'Todos' },
  { type: 'usuario', label: 'Um usuário' },
  { type: 'servidor', label: 'Um servidor' }
]

function emptyTargetFor(type: AvisoTargetType): AvisoTarget {
  if (type === 'usuario') return { type: 'usuario', id: '', label: '' }
  if (type === 'servidor') return { type: 'servidor', id: '', label: '' }
  return { type: 'todos' }
}

function ScopeSelector({
  value,
  onSelect
}: {
  value: AvisoTargetType
  onSelect(type: AvisoTargetType): void
}): React.JSX.Element {
  return (
    <div role="radiogroup" aria-label="Destinatário do aviso" className="flex flex-wrap gap-2">
      {SCOPES.map((scope) => {
        const active = value === scope.type
        return (
          <button
            key={scope.type}
            type="button"
            role="radio"
            aria-checked={active}
            onClick={() => onSelect(scope.type)}
            className={`focus-ring rounded-lg border px-3 py-1.5 text-ds-sm font-medium transition-colors ${
              active
                ? 'border-brand bg-brand/15 text-strong'
                : 'border-subtle bg-surface text-secondary hover:bg-fg/5'
            }`}
          >
            {scope.label}
          </button>
        )
      })}
    </div>
  )
}

function OptionRow({
  option,
  onPick
}: {
  option: TargetOption
  onPick(option: TargetOption): void
}): React.JSX.Element {
  return (
    <li>
      <button
        type="button"
        onClick={() => onPick(option)}
        className="focus-ring flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left transition-colors hover:bg-fg/5"
      >
        {option.kind === 'usuario' ? (
          <Avatar userId={option.id} name={option.primary} avatarUrl={option.avatarUrl} size={28} />
        ) : (
          <ServerIcon name={option.primary} iconUrl={option.avatarUrl} size="md" shape="md" />
        )}
        <span className="min-w-0 flex-1">
          <span className="block truncate text-ds-sm font-medium text-strong">{option.primary}</span>
          <span className="block truncate text-ds-xs text-muted">{option.secondary}</span>
        </span>
      </button>
    </li>
  )
}

function TargetSearchBox({
  kind,
  onPick
}: {
  kind: 'usuario' | 'servidor'
  onPick(option: TargetOption): void
}): React.JSX.Element {
  const [query, setQuery] = useState('')
  const { items, loading, failed } = useTargetSearch(kind, query)
  const label = kind === 'usuario' ? 'Buscar usuário' : 'Buscar servidor'
  const placeholder = kind === 'usuario' ? 'Nome, @ ou e-mail' : 'Nome do servidor ou @ do dono'

  return (
    <div className="flex flex-col gap-2">
      <Input
        label={label}
        value={query}
        placeholder={placeholder}
        onChange={(e) => setQuery(e.target.value)}
      />
      <div className="max-h-52 overflow-y-auto rounded-lg border border-subtle bg-surface p-1.5">
        {loading && <p className="px-2 py-2 text-ds-xs text-muted">Buscando…</p>}
        {!loading && failed && (
          <p className="px-2 py-2 text-ds-xs text-danger">Não foi possível buscar agora.</p>
        )}
        {!loading && !failed && items.length === 0 && (
          <p className="px-2 py-2 text-ds-xs text-muted">Nenhum resultado encontrado.</p>
        )}
        {!loading && !failed && items.length > 0 && (
          <ul className="flex flex-col gap-0.5">
            {items.map((opt) => (
              <OptionRow key={opt.id} option={opt} onPick={onPick} />
            ))}
          </ul>
        )}
      </div>
    </div>
  )
}

/** Seletor de destinatário na aba Avisos: todos, um usuário ou um servidor. */
function AvisoTargetPicker({ target, onChange }: AvisoTargetPickerProps): React.JSX.Element {
  const kind = target.type
  return (
    <fieldset className="flex flex-col gap-2.5">
      <legend className="mb-1 text-ds-sm font-medium text-secondary">Enviar para</legend>
      <ScopeSelector
        value={kind}
        onSelect={(next) => {
          if (next !== kind) onChange(emptyTargetFor(next))
        }}
      />
      {target.type !== 'todos' && target.id && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-brand/40 bg-brand/10 px-3 py-2">
          <span className="min-w-0 truncate text-ds-sm font-medium text-strong">
            {target.type === 'servidor' ? `Servidor: ${target.label}` : target.label}
          </span>
          <Button type="button" variant="ghost" onClick={() => onChange(emptyTargetFor(target.type))}>
            Trocar
          </Button>
        </div>
      )}
      {target.type !== 'todos' && !target.id && (
        <TargetSearchBox
          kind={target.type}
          onPick={(opt) => onChange({ type: target.type, id: opt.id, label: opt.label })}
        />
      )}
    </fieldset>
  )
}

export default AvisoTargetPicker
