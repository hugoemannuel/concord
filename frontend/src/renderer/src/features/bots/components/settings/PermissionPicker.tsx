import { useState } from 'react'
import Button from '../../../../shared/ui/Button'
import PermissionSwitches from '../../../servers/components/PermissionSwitches'
import { BOT_PRESETS, permissionSummary, presetOf } from '../../lib/botPermissions'

const OPTION = 'focus-ring flex min-h-16 w-full cursor-pointer flex-col justify-center rounded-lg border px-3 py-2 text-left transition-colors'
const optionClass = (on: boolean): string =>
  `${OPTION} ${on ? 'border-brand bg-brand/15' : 'border-subtle bg-fg/5 hover:bg-fg/10'}`

/** O que o bot pede para poder fazer: três conjuntos prontos ou uma por uma. */
export default function PermissionPicker({
  value,
  saving,
  onSave
}: {
  value: number
  saving: boolean
  onSave: (permissions: number) => void
}): React.JSX.Element {
  // null = fechado; número = o que está marcado e ainda não foi salvo.
  const [custom, setCustom] = useState<number | null>(null)
  const preset = presetOf(value)

  return (
    <div className="flex flex-col gap-3">
      <div role="group" aria-label="O que o bot pede" className="grid gap-2 sm:grid-cols-3">
        {BOT_PRESETS.map((p) => (
          <button
            key={p.id}
            type="button"
            aria-pressed={preset?.id === p.id}
            disabled={saving}
            onClick={() => {
              setCustom(null)
              if (preset?.id !== p.id) onSave(p.permissions)
            }}
            className={optionClass(preset?.id === p.id)}
          >
            <span className="text-ds-sm font-medium text-strong">{p.label}</span>
            <span className="text-ds-xs text-muted">{p.description}</span>
          </button>
        ))}
      </div>
      {!preset && <p className="text-ds-sm text-secondary">Escolha própria: {permissionSummary(value)}.</p>}
      {custom === null ? (
        <Button variant="ghost" size="sm" className="self-start max-sm:min-h-10" onClick={() => setCustom(value)}>
          Escolher uma por uma
        </Button>
      ) : (
        <>
          <PermissionSwitches value={custom} onChange={setCustom} canToggle={() => true} />
          <div className="flex flex-wrap gap-2">
            <Button
              loading={saving}
              onClick={() => {
                onSave(custom)
                setCustom(null)
              }}
            >
              Salvar permissões
            </Button>
            <Button variant="ghost" onClick={() => setCustom(null)}>
              Cancelar
            </Button>
          </div>
        </>
      )}
    </div>
  )
}
