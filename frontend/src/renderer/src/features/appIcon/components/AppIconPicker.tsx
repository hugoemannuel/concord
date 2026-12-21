import { useEffect } from 'react'
import type { AppIconId } from '../../../../../shared/appIcons'
import { APP_ICONS, appIconLimits } from '../lib/appIconCatalog'
import { useAppIconStore } from '../store/appIconStore'

/** A grade de ícones (sem dados: recebe tudo por props). */
export function AppIconGrid({
  icon,
  platform,
  onChoose
}: {
  icon: AppIconId
  /** Sistema do desktop; undefined no navegador. */
  platform: string | undefined
  onChoose: (id: AppIconId) => void
}): React.JSX.Element {
  return (
    <fieldset className="min-w-0">
      <legend className="mb-1 text-ds-sm font-medium text-muted">Ícone do app</legend>
      <p className="mb-3 text-ds-sm text-muted">{appIconLimits(platform)} A escolha vale só neste aparelho.</p>
      <div className="grid grid-cols-3 gap-3 sm:grid-cols-4 lg:grid-cols-6">
        {APP_ICONS.map((option) => (
          <label key={option.id} className="group min-w-0 cursor-pointer text-center">
            <input
              type="radio"
              name="salinha-app-icon"
              value={option.id}
              checked={icon === option.id}
              onChange={() => onChoose(option.id)}
              className="peer sr-only"
            />
            <span
              className={`flex justify-center rounded-lg border-2 bg-fg/5 p-3 transition-colors peer-focus-visible:ring-2 peer-focus-visible:ring-brand ${
                icon === option.id ? 'border-brand' : 'border-subtle group-hover:border-strong'
              }`}
            >
              <img src={option.svg} alt="" width={56} height={56} loading="lazy" className="size-14" />
            </span>
            <span
              className={`mt-1.5 block truncate text-ds-xs font-medium ${icon === option.id ? 'text-strong' : 'text-secondary'}`}
            >
              {option.label}
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  )
}

/** Configurações → Aparência: o ícone do app neste aparelho (docs/adr/0118). */
export default function AppIconPicker(): React.JSX.Element {
  const { icon, load, choose } = useAppIconStore()
  useEffect(() => void load(), [load])
  return <AppIconGrid icon={icon} platform={window.api?.platform} onChoose={(id) => void choose(id)} />
}
