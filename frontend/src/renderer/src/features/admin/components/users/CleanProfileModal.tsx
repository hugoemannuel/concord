import { useState } from 'react'
import Button from '../../../../shared/ui/Button'
import Input from '../../../../shared/ui/Input'
import Modal from '../../../../shared/ui/Modal'
import type { ProfileCleanItem, UserProfileSummary } from '../../api/admin'
import { MAX_REASON } from '../../lib/userActions'
import {
  allProfileEmpty,
  applyEditOutcome,
  profileCleanOptions,
  toggleCleanItem,
  validateCleanForm,
  type EditOutcome,
  type ProfileCleanOption
} from '../../lib/userModeration'

function CleanItemRow({
  option,
  checked,
  disabled,
  onToggle
}: {
  option: ProfileCleanOption
  checked: boolean
  disabled: boolean
  onToggle: (item: ProfileCleanItem) => void
}): React.JSX.Element {
  const locked = disabled || option.empty
  const rowTone = locked ? 'cursor-not-allowed opacity-60' : 'cursor-pointer hover:bg-fg/5'
  return (
    <label className={`flex min-h-11 items-start gap-3 rounded-md px-2 py-2 ${rowTone}`}>
      <input
        type="checkbox"
        checked={checked}
        disabled={locked}
        onChange={() => onToggle(option.item)}
        className="focus-ring mt-0.5 size-5 shrink-0 cursor-pointer accent-brand disabled:cursor-not-allowed"
      />
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="text-ds-sm text-normal">{option.label}</span>
        {option.empty && <span className="text-ds-xs text-muted">Já está vazio</span>}
        {option.preview && (
          <span className="break-words text-ds-xs text-muted">{option.preview}</span>
        )}
      </span>
    </label>
  )
}

export interface CleanProfileBodyProps {
  options: ProfileCleanOption[]
  allEmpty: boolean
  selected: ProfileCleanItem[]
  reason: string
  error: string | null
  teamTarget: boolean
  pending: boolean
  onToggle: (item: ProfileCleanItem) => void
  onReason: (reason: string) => void
  onSubmit: () => void
  onCancel: () => void
}

/** Corpo do formulário de limpeza seletiva do perfil global. */
export function CleanProfileBody({
  options,
  allEmpty,
  selected,
  reason,
  error,
  teamTarget,
  pending,
  onToggle,
  onReason,
  onSubmit,
  onCancel
}: CleanProfileBodyProps): React.JSX.Element {
  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={(e) => {
        e.preventDefault()
        onSubmit()
      }}
    >
      <p className="text-ds-sm text-normal">Escolha o que remover do perfil global desta conta.</p>
      {teamTarget && <p className="text-ds-sm font-medium text-warning">Esta conta é do time.</p>}
      {allEmpty && <p className="text-ds-sm text-muted">Nenhum item preenchido para limpar.</p>}
      <fieldset className="flex min-w-0 flex-col gap-1" disabled={pending}>
        <legend className="sr-only">Itens do perfil</legend>
        {options.map((opt) => (
          <CleanItemRow
            key={opt.item}
            option={opt}
            checked={selected.includes(opt.item)}
            disabled={pending}
            onToggle={onToggle}
          />
        ))}
      </fieldset>
      <Input
        label="Motivo (opcional)"
        value={reason}
        maxLength={MAX_REASON}
        disabled={pending || allEmpty}
        onChange={(e) => onReason(e.target.value)}
      />
      {error && (
        <p role="alert" className="break-words text-ds-sm text-danger">
          {error}
        </p>
      )}
      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <Button type="button" variant="ghost" onClick={onCancel} disabled={pending}>
          Cancelar
        </Button>
        <Button
          type="submit"
          variant="danger"
          loading={pending}
          disabled={allEmpty || selected.length === 0}
        >
          Limpar selecionados
        </Button>
      </div>
    </form>
  )
}

function CleanProfileForm({
  profile,
  teamTarget,
  pending,
  onSave,
  onCancel
}: {
  profile?: UserProfileSummary
  teamTarget: boolean
  pending: boolean
  onSave: (items: ProfileCleanItem[], reason: string) => Promise<EditOutcome>
  onCancel: () => void
}): React.JSX.Element {
  const [selected, setSelected] = useState<ProfileCleanItem[]>([])
  const [reason, setReason] = useState('')
  const [error, setError] = useState<string | null>(null)
  const options = profileCleanOptions(profile)
  const allEmpty = allProfileEmpty(profile)

  const submit = async (): Promise<void> => {
    const localError = validateCleanForm(selected, reason)
    if (localError) return setError(localError)
    applyEditOutcome(await onSave(selected, reason), setError, onCancel)
  }

  return (
    <CleanProfileBody
      options={options}
      allEmpty={allEmpty}
      selected={selected}
      reason={reason}
      error={error}
      teamTarget={teamTarget}
      pending={pending}
      onToggle={(item) => {
        setSelected((cur) => toggleCleanItem(cur, item))
        setError(null)
      }}
      onReason={(r) => {
        setReason(r)
        setError(null)
      }}
      onSubmit={() => void submit()}
      onCancel={onCancel}
    />
  )
}

/** Modal para limpar itens do perfil global de uma conta. */
export function CleanProfileModal({
  open,
  profile,
  teamTarget,
  pending,
  onSave,
  onCancel
}: {
  open: boolean
  profile?: UserProfileSummary
  teamTarget: boolean
  pending: boolean
  onSave: (items: ProfileCleanItem[], reason: string) => Promise<EditOutcome>
  onCancel: () => void
}): React.JSX.Element {
  return (
    <Modal open={open} title="Limpar itens do perfil" onClose={pending ? undefined : onCancel}>
      {open && (
        <CleanProfileForm
          profile={profile}
          teamTarget={teamTarget}
          pending={pending}
          onSave={onSave}
          onCancel={onCancel}
        />
      )}
    </Modal>
  )
}
