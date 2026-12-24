import Input from '../../../../shared/ui/Input'
import { PLUGIN_ICONS, type PluginIconName } from '../../api/plugins'
import { detectPermissions, sourceNotes, type PluginSourceCode } from '../../lib/ai/source'
import { PERMISSION_INFO, PLUGIN_PERMISSIONS, type PluginPermission } from '../../lib/permissions'
import { PLUGIN_ICON_INFO } from '../../lib/pluginIcon'

interface FieldsProps {
  draft: PluginSourceCode
  onChange: (patch: Partial<PluginSourceCode>) => void
  readOnly?: boolean
}

function IconPicker({ value, onPick }: { value: PluginIconName; onPick: (icon: PluginIconName) => void }): React.JSX.Element {
  return (
    <fieldset className="flex flex-col gap-1.5">
      <legend className="mb-1.5 text-ds-sm font-medium text-secondary">Ícone</legend>
      <div className="flex flex-wrap gap-1">
        {PLUGIN_ICONS.map((name) => {
          const { icon: Icon, label } = PLUGIN_ICON_INFO[name]
          const chosen = value === name
          return (
            <label
              key={name}
              title={label}
              className={`flex size-10 cursor-pointer items-center justify-center rounded-md border focus-within:ring-2 focus-within:ring-brand ${
                chosen ? 'border-brand bg-brand/15 text-brand' : 'border-transparent text-muted hover:bg-fg/10'
              }`}
            >
              <input
                type="radio"
                name="plugin-icone"
                checked={chosen}
                onChange={() => onPick(name)}
                aria-label={label}
                className="sr-only"
              />
              <Icon size={20} />
            </label>
          )
        })}
      </div>
    </fieldset>
  )
}

/** Marca e desmarca o que o plugin pede, e avisa do que o código usa e não está marcado. */
function PermissionPicker({ draft, onChange }: FieldsProps): React.JSX.Element {
  const missing = detectPermissions(draft.html).filter((p) => !draft.permissions.includes(p))
  const set = (list: readonly PluginPermission[]): void =>
    onChange({ permissions: PLUGIN_PERMISSIONS.filter((p) => list.includes(p)) })
  const toggle = (p: PluginPermission): void =>
    set(draft.permissions.includes(p) ? draft.permissions.filter((x) => x !== p) : [...draft.permissions, p])
  return (
    <fieldset className="flex flex-col">
      <legend className="mb-1.5 text-ds-sm font-medium text-secondary">O que o plugin pede</legend>
      {PLUGIN_PERMISSIONS.map((p) => (
        <label key={p} className="flex min-h-10 cursor-pointer items-start gap-3 py-1.5">
          <input
            type="checkbox"
            checked={draft.permissions.includes(p)}
            onChange={() => toggle(p)}
            className="mt-0.5 size-4 shrink-0 accent-brand"
          />
          <span className="min-w-0">
            <span className="block text-ds-sm text-strong">{PERMISSION_INFO[p].title}</span>
            <span className="block text-ds-xs text-muted">{PERMISSION_INFO[p].description}</span>
          </span>
        </label>
      ))}
      {missing.length > 0 && (
        <button
          type="button"
          onClick={() => set([...draft.permissions, ...missing])}
          className="focus-ring mt-1 min-h-10 cursor-pointer rounded-md bg-warning/10 px-3 py-2 text-left text-ds-xs text-normal hover:bg-warning/15"
        >
          O código usa algo que não está marcado: {missing.map((p) => PERMISSION_INFO[p].title.toLowerCase()).join(', ')}.{' '}
          <b className="text-warning">Marcar agora</b>
        </button>
      )}
    </fieldset>
  )
}

function CodeField({ draft, onChange }: FieldsProps): React.JSX.Element {
  const notes = sourceNotes(draft.html)
  return (
    <label className="flex flex-col gap-1.5 text-ds-sm font-medium text-secondary">
      Código (HTML)
      <textarea
        value={draft.html}
        onChange={(e) => onChange({ html: e.target.value })}
        rows={18}
        spellCheck={false}
        autoCapitalize="off"
        autoCorrect="off"
        wrap="off"
        placeholder="<!doctype html>"
        className="glass-input resize-y overflow-auto font-mono text-ds-xs!"
      />
      {notes.map((note) => (
        <span key={note} role="status" className="text-ds-xs font-normal text-warning">
          {note}
        </span>
      ))}
    </label>
  )
}

/** A ficha e o código do plugin. */
export default function EditorFields({ draft, onChange, readOnly = false }: FieldsProps): React.JSX.Element {
  return (
    <fieldset disabled={readOnly} className="flex min-w-0 flex-col gap-5 border-0 p-0">
      <Input label="Nome" value={draft.name} maxLength={40} onChange={(e) => onChange({ name: e.target.value })} />
      <Input
        label="Descrição"
        value={draft.description}
        maxLength={120}
        placeholder="Para que serve, em uma frase"
        onChange={(e) => onChange({ description: e.target.value })}
      />
      <IconPicker value={draft.icon} onPick={(icon) => onChange({ icon })} />
      <CodeField draft={draft} onChange={onChange} />
      <PermissionPicker draft={draft} onChange={onChange} />
    </fieldset>
  )
}
