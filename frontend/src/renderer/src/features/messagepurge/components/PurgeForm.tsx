import Button from '../../../shared/ui/Button'
import { Field, inputClass } from '../../settings/components/profile/ProfileField'
import type { PurgeTargets } from '../api/messagePurge'
import { canSubmit, selectWhere, type PurgeFormState } from '../lib/purgeForm'
import { SINCE_OPTIONS, WHERE_OPTIONS, confirmLabel, countLabel, countSentence } from '../lib/purgeScope'
import ChoiceChips from './ChoiceChips'
import PurgeTargetPicker from './PurgeTargetPicker'

export interface PurgeFormProps {
  state: PurgeFormState
  targets: PurgeTargets | null
  busy: boolean
  error: string | null
  onChange: (next: PurgeFormState) => void
  onSubmit: () => void
  onCancel: () => void
}

function CountNotice({ count }: { count: number | null }): React.JSX.Element | null {
  if (count === null) return null
  if (count === 0) return <p className="text-ds-sm text-secondary">Nenhuma mensagem sua nesse alcance.</p>
  return (
    <p className="rounded-md bg-danger/10 px-3 py-2 text-ds-sm text-strong">
      <strong>{countLabel(count)}</strong> {countSentence(count)}
    </p>
  )
}

function TargetChoice({ state, targets, onChange }: Pick<PurgeFormProps, 'state' | 'targets' | 'onChange'>): React.JSX.Element | null {
  const { where } = state.scope
  if (!targets || (where !== 'dm' && where !== 'server')) return null
  const list = where === 'dm' ? targets.dms : targets.servers
  return (
    <PurgeTargetPicker
      label={where === 'dm' ? 'Conversa' : 'Servidor'}
      targets={list}
      selected={state.scope.targetId}
      onSelect={(id) => onChange({ ...state, scope: { ...state.scope, targetId: id } })}
    />
  )
}

/** A escolha do alcance, a contagem e a confirmação (senha + caixa). */
export default function PurgeForm(props: PurgeFormProps): React.JSX.Element {
  const { state, busy, error, onChange, onSubmit, onCancel } = props
  const set = (patch: Partial<PurgeFormState>): void => onChange({ ...state, ...patch })
  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={(e) => {
        e.preventDefault()
        if (canSubmit(state, busy)) onSubmit()
      }}
    >
      <div>
        <p className="mb-1.5 text-ds-xs font-medium text-secondary">Onde</p>
        <ChoiceChips
          label="Onde"
          options={WHERE_OPTIONS}
          value={state.scope.where}
          onChange={(w) => set({ scope: selectWhere(state.scope, w) })}
        />
        <TargetChoice {...props} />
      </div>
      <div>
        <p className="mb-1.5 text-ds-xs font-medium text-secondary">De quando</p>
        <ChoiceChips
          label="De quando"
          options={SINCE_OPTIONS}
          value={state.scope.since}
          onChange={(since) => set({ scope: { ...state.scope, since } })}
        />
      </div>
      <CountNotice count={state.count} />
      <Field label="Senha atual">
        <input
          value={state.password}
          type="password"
          autoComplete="current-password"
          onChange={(e) => set({ password: e.target.value })}
          className={inputClass}
          aria-label="Senha atual"
        />
      </Field>
      <label className="flex cursor-pointer items-start gap-2 text-ds-sm text-strong">
        <input
          type="checkbox"
          checked={state.confirmed}
          onChange={(e) => set({ confirmed: e.target.checked })}
          className="focus-ring mt-0.5 h-4 w-4 shrink-0 accent-danger"
        />
        Entendo que não dá para desfazer.
      </label>
      {error && (
        <p role="alert" className="text-ds-xs text-danger">
          {error}
        </p>
      )}
      <div className="flex flex-wrap justify-end gap-2">
        <Button type="button" variant="secondary" onClick={onCancel} disabled={busy} className="min-h-10">
          Cancelar
        </Button>
        <Button type="submit" variant="danger" loading={busy} disabled={!canSubmit(state, busy)} className="min-h-10">
          {confirmLabel(state.count ?? 0)}
        </Button>
      </div>
    </form>
  )
}
