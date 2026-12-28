import { useEffect, useId, useState } from 'react'
import Button from '../../../../shared/ui/Button'
import Input from '../../../../shared/ui/Input'
import Modal from '../../../../shared/ui/Modal'
import {
  defaultDraft,
  draftFromEvent,
  durationPresets,
  formatMinutes,
  kindOptions,
  maxDurationMinutes,
  validateDraft,
  type AdminXpEvent,
  type RandomXpEventKind,
  type XpEventDraft
} from '../../lib/xpEventsAdmin'

interface FormProps {
  open: boolean
  editing: AdminXpEvent | null
  saving: boolean
  serverError: string | null
  onSubmit: (draft: XpEventDraft) => void
  onClose: () => void
}

function submitLabel(editing: AdminXpEvent | null, mode: XpEventDraft['mode']): string {
  if (editing) return 'Salvar alteração'
  return mode === 'now' ? 'Disparar agora' : 'Agendar evento'
}

export function XpEventFormModal({
  open,
  editing,
  saving,
  serverError,
  onSubmit,
  onClose
}: FormProps): React.JSX.Element {
  const kindId = useId()
  const [draft, setDraft] = useState<XpEventDraft>(() =>
    editing ? draftFromEvent(editing) : defaultDraft()
  )
  const [localError, setLocalError] = useState<string | null>(null)

  useEffect(() => {
    if (!open) return
    setDraft(editing ? draftFromEvent(editing) : defaultDraft())
    setLocalError(null)
  }, [open, editing])

  const editingManual = editing ? editing.manual : true
  const maxMinutes = maxDurationMinutes(draft.kind, editingManual)
  const presets = durationPresets(draft.kind, editingManual)
  const error = localError ?? serverError

  function handleKindChange(kind: RandomXpEventKind): void {
    const nextMax = maxDurationMinutes(kind, editingManual)
    setDraft((prev) => ({
      ...prev,
      kind,
      minutes: Math.min(prev.minutes, nextMax)
    }))
    setLocalError(null)
  }

  function handleSubmit(e: React.FormEvent): void {
    e.preventDefault()
    const message = validateDraft(draft, editingManual)
    if (message) {
      setLocalError(message)
      return
    }
    setLocalError(null)
    onSubmit(draft)
  }

  return (
    <Modal
      open={open}
      title={editing ? 'Alterar evento de XP' : 'Novo evento de XP'}
      onClose={saving ? undefined : onClose}
      wide
    >
      <form noValidate className="flex flex-col gap-4" onSubmit={handleSubmit}>
        {!editing && (
          <div className="flex flex-wrap gap-2" role="group" aria-label="Quando começar">
            <Button
              type="button"
              size="md"
              variant={draft.mode === 'now' ? 'primary' : 'ghost'}
              aria-pressed={draft.mode === 'now'}
              onClick={() => {
                setDraft((prev) => ({ ...prev, mode: 'now' }))
                setLocalError(null)
              }}
            >
              Começar agora
            </Button>
            <Button
              type="button"
              size="md"
              variant={draft.mode === 'schedule' ? 'primary' : 'ghost'}
              aria-pressed={draft.mode === 'schedule'}
              onClick={() => {
                setDraft((prev) => ({ ...prev, mode: 'schedule' }))
                setLocalError(null)
              }}
            >
              Agendar data
            </Button>
          </div>
        )}

        <div className="flex flex-col gap-1.5">
          <label htmlFor={kindId} className="text-ds-sm font-medium text-normal">
            Tipo
          </label>
          <select
            id={kindId}
            name="kind"
            value={draft.kind}
            onChange={(e) => handleKindChange(e.target.value as RandomXpEventKind)}
            className="glass-input focus-ring"
          >
            {kindOptions().map((opt) => (
              <option key={opt.kind} value={opt.kind} className="bg-modal text-strong">
                {opt.label}
              </option>
            ))}
          </select>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {draft.mode === 'schedule' && (
            <Input
              label="Início (horário local)"
              name="starts_at"
              autoComplete="off"
              type="datetime-local"
              value={draft.startsAt}
              onChange={(e) => {
                setDraft((prev) => ({ ...prev, startsAt: e.target.value }))
                setLocalError(null)
              }}
            />
          )}
          <Input
            label="Duração"
            name="minutes"
            autoComplete="off"
            inputMode="numeric"
            type="number"
            min={1}
            max={maxMinutes}
            value={Number.isNaN(draft.minutes) ? '' : draft.minutes}
            onChange={(e) => {
              const next = e.target.value === '' ? Number.NaN : Number(e.target.value)
              setDraft((prev) => ({ ...prev, minutes: next }))
              setLocalError(null)
            }}
          />
        </div>

        <div className="flex flex-wrap gap-2">
          {presets.map((minutes) => (
            <Button
              key={minutes}
              type="button"
              size="md"
              variant={draft.minutes === minutes ? 'secondary' : 'ghost'}
              aria-pressed={draft.minutes === minutes}
              onClick={() => {
                setDraft((prev) => ({ ...prev, minutes }))
                setLocalError(null)
              }}
            >
              {formatMinutes(minutes)}
            </Button>
          ))}
        </div>

        <p className="text-ds-xs text-muted">
          Feriados e sobreposições com outros eventos são bloqueados automaticamente. Multiplicador fixo em 2x.
        </p>

        {error && (
          <p role="alert" className="rounded-lg bg-danger/15 p-3 text-ds-sm text-danger">
            {error}
          </p>
        )}

        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button type="button" variant="ghost" onClick={onClose} disabled={saving}>
            Cancelar
          </Button>
          <Button type="submit" loading={saving}>
            {submitLabel(editing, draft.mode)}
          </Button>
        </div>
      </form>
    </Modal>
  )
}
