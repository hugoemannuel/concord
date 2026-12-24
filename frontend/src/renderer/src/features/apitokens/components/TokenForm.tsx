import { useId, useState, type FormEvent } from 'react'
import Button from '../../../shared/ui/Button'
import Input from '../../../shared/ui/Input'
import type { Permission } from '../../oauth/api/authorization'
import PermissionPicker from '../../oauth/components/PermissionPicker'
import {
  EMPTY_DRAFT,
  EXPIRY_OPTIONS,
  hasTokenErrors,
  tokenDraftErrors,
  type TokenDraft
} from '../lib/tokenDraft'

function ExpirySelect({
  value,
  onChange
}: {
  value: number
  onChange: (days: number) => void
}): React.JSX.Element {
  const id = useId()
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-ds-sm font-medium text-secondary">
        Validade
      </label>
      <select
        id={id}
        className="glass-input"
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
      >
        {EXPIRY_OPTIONS.map((o) => (
          <option key={o.value} value={o.value} className="bg-floating">
            {o.label}
          </option>
        ))}
      </select>
      {value === 0 && (
        <p className="text-ds-sm text-warning">
          Um token sem validade vale até você apagar. Prefira um prazo.
        </p>
      )}
    </div>
  )
}

const focusField = (form: HTMLFormElement, name: string): void =>
  form.querySelector<HTMLInputElement>(`[name="${name}"]`)?.focus()

/** Criar um token: nome, permissões e validade. */
export default function TokenForm({
  permissions,
  onCreate,
  onCancel
}: {
  permissions: Permission[]
  /** Devolve a frase do erro, ou null se criou. */
  onCreate: (draft: TokenDraft) => Promise<string | null>
  onCancel: () => void
}): React.JSX.Element {
  const [draft, setDraft] = useState(EMPTY_DRAFT)
  const [tried, setTried] = useState(false)
  const [busy, setBusy] = useState(false)
  const [failure, setFailure] = useState<string | null>(null)
  const errors = tokenDraftErrors(draft)

  const toggle = (id: string): void =>
    setDraft((d) => ({
      ...d,
      scopes: d.scopes.includes(id) ? d.scopes.filter((s) => s !== id) : [...d.scopes, id]
    }))

  const submit = async (e: FormEvent<HTMLFormElement>): Promise<void> => {
    e.preventDefault()
    setTried(true)
    if (errors.name) focusField(e.currentTarget, 'token-name')
    if (hasTokenErrors(errors)) return
    setBusy(true)
    setFailure(await onCreate(draft))
    setBusy(false)
  }

  return (
    <form className="flex flex-col gap-5" onSubmit={(e) => void submit(e)} noValidate>
      <Input
        label="Nome"
        name="token-name"
        placeholder="Ex.: backup do computador…"
        autoComplete="off"
        value={draft.name}
        error={tried ? errors.name : null}
        onChange={(e) => setDraft((d) => ({ ...d, name: e.target.value }))}
      />
      <PermissionPicker
        title="O que ele vai poder fazer"
        permissions={permissions}
        granted={draft.scopes}
        disabled={busy}
        emptyHint={tried ? 'Marque pelo menos uma permissão.' : ''}
        onToggle={toggle}
      />
      <ExpirySelect
        value={draft.expiresInDays}
        onChange={(expiresInDays) => setDraft((d) => ({ ...d, expiresInDays }))}
      />
      {failure && (
        <p role="alert" className="text-ds-sm text-danger">
          {failure}
        </p>
      )}
      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <Button type="button" variant="ghost" disabled={busy} onClick={onCancel}>
          Cancelar
        </Button>
        <Button type="submit" loading={busy}>
          Criar token
        </Button>
      </div>
    </form>
  )
}
