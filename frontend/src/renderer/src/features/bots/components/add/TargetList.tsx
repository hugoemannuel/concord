import ServerIcon from '../../../../shared/ui/ServerIcon'
import type { InstallTarget } from '../../api/bots'

/** Escolher o servidor (um só). Onde o bot já está aparece travado. */
export default function TargetList({
  targets,
  value,
  onChange
}: {
  targets: InstallTarget[]
  value: string | null
  onChange: (serverId: string) => void
}): React.JSX.Element {
  return (
    <fieldset className="min-w-0">
      <legend className="mb-2 text-ds-sm font-semibold text-strong">Em qual servidor?</legend>
      <div className="flex max-h-56 flex-col gap-1 overflow-y-auto">
        {targets.map((t) => (
          <label
            key={t.id}
            className={`flex min-h-12 items-center gap-3 rounded-lg border px-3 py-1.5 focus-within:ring-2 focus-within:ring-inset focus-within:ring-brand ${
              value === t.id ? 'border-brand bg-brand/15' : 'border-subtle bg-fg/5'
            } ${t.installed ? 'opacity-60' : 'cursor-pointer hover:bg-fg/10'}`}
          >
            <input
              type="radio"
              name="servidor-do-bot"
              className="accent-brand"
              checked={value === t.id}
              disabled={t.installed}
              onChange={() => onChange(t.id)}
            />
            <ServerIcon name={t.name} iconUrl={t.icon_url} />
            <span className="min-w-0 flex-1 truncate text-ds-sm text-strong">{t.name}</span>
            {t.installed && <span className="shrink-0 text-ds-xs text-muted">Já está aqui</span>}
          </label>
        ))}
      </div>
    </fieldset>
  )
}
