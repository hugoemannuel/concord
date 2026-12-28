import { useEffect, useState } from 'react'
import Avatar from '../../../shared/ui/Avatar'
import Button from '../../../shared/ui/Button'
import { FlagIcon } from '../../../shared/ui/icons'
import Modal from '../../../shared/ui/Modal'
import ServerIcon from '../../../shared/ui/ServerIcon'
import type { ReportDestination } from '../api/reports'
import {
  categoriesForTarget,
  DESTINATION_META,
  destinationNote,
  destinationsForTarget,
  REPORT_MAX_DETAILS,
  type ReportModalTarget,
  reportTitle
} from '../lib/reportMeta'
import { submitReportForm } from '../lib/reportSubmit'
import { useReportModalStore } from '../store/reportModalStore'

function TargetPreview({ target }: { target: ReportModalTarget }): React.JSX.Element {
  if (target.kind === 'message') {
    return (
      <div className="rounded-lg border border-subtle bg-surface p-3">
        <p className="text-ds-xs font-semibold text-strong">{target.authorName}</p>
        {target.preview ? (
          <p className="mt-1 line-clamp-3 break-words text-ds-xs text-muted">{target.preview}</p>
        ) : (
          <p className="mt-1 text-ds-xs text-faint">Mensagem selecionada</p>
        )}
      </div>
    )
  }
  if (target.kind === 'server') {
    return (
      <div className="flex items-center gap-3 rounded-lg border border-subtle bg-surface p-3">
        <ServerIcon name={target.name} iconUrl={target.iconUrl} size="lg" shape="xl" />
        <p className="min-w-0 break-words text-ds-sm font-semibold text-strong">{target.name}</p>
      </div>
    )
  }
  return (
    <div className="flex items-center gap-3 rounded-lg border border-subtle bg-surface p-3">
      <Avatar userId={target.userId} name={target.displayName} avatarUrl={target.avatarUrl} size={36} />
      <div className="min-w-0">
        <p className="truncate text-ds-sm font-semibold text-strong">{target.displayName}</p>
        {target.username && <p className="truncate text-ds-xs text-muted">@{target.username}</p>}
      </div>
    </div>
  )
}

function DestinationPicker({
  options,
  note,
  value,
  onChange
}: {
  options: ReportDestination[]
  /** Com um destino só, não há o que escolher: diz para onde vai. */
  note: string
  value: ReportDestination
  onChange: (dest: ReportDestination) => void
}): React.JSX.Element {
  if (options.length <= 1) {
    return (
      <p className="rounded-lg border border-subtle bg-surface px-3 py-2 text-ds-xs text-secondary">
        {note}
      </p>
    )
  }
  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="mb-1 text-ds-xs font-semibold uppercase tracking-wide text-muted">
        Para quem enviar?
      </legend>
      {options.map((dest) => {
        const meta = DESTINATION_META[dest]
        const selected = value === dest
        return (
          <label
            key={dest}
            className={`focus-ring flex cursor-pointer items-start gap-3 rounded-lg border p-3 transition-colors ${
              selected ? 'border-brand bg-brand/10' : 'border-subtle bg-surface hover:bg-fg/5'
            }`}
          >
            <input
              type="radio"
              name="report-destination"
              checked={selected}
              onChange={() => onChange(dest)}
              className="mt-0.5 accent-brand"
            />
            <span className="min-w-0">
              <span className="block text-ds-sm font-medium text-strong">{meta.label}</span>
              <span className="block text-ds-xs text-muted">{meta.description}</span>
            </span>
          </label>
        )
      })}
    </fieldset>
  )
}

function ReportModalBody({
  target,
  onClose
}: {
  target: ReportModalTarget
  onClose: () => void
}): React.JSX.Element {
  const destinations = destinationsForTarget(target)
  const categories = categoriesForTarget(target)
  const [destination, setDestination] = useState<ReportDestination>(destinations[0])
  const [category, setCategory] = useState<string>(categories[0].id)
  const [details, setDetails] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  useEffect(() => {
    setDestination(destinationsForTarget(target)[0])
    setCategory(categoriesForTarget(target)[0].id)
    setDetails('')
    setError(null)
    setSubmitting(false)
  }, [target])

  const handleSubmit = async (e: React.FormEvent): Promise<void> => {
    e.preventDefault()
    setSubmitting(true)
    setError(null)
    const errMsg = await submitReportForm(target, { destination, category, details }, onClose)
    if (errMsg) setError(errMsg)
    setSubmitting(false)
  }

  return (
    <form onSubmit={(e) => void handleSubmit(e)} className="flex flex-col gap-4">
      <TargetPreview target={target} />

      <DestinationPicker
        options={destinations}
        note={destinationNote(target)}
        value={destination}
        onChange={setDestination}
      />

      <fieldset className="flex flex-col gap-1.5" role="radiogroup" aria-label="Qual é o motivo?">
        <legend className="mb-1 text-ds-xs font-semibold uppercase tracking-wide text-muted">
          Qual é o motivo?
        </legend>
        {categories.map((item) => (
          <label
            key={item.id}
            className={`focus-ring flex cursor-pointer items-center gap-2.5 rounded-md border px-3 py-2 text-ds-sm transition-colors ${
              category === item.id
                ? 'border-brand bg-brand/10 text-strong'
                : 'border-subtle bg-input text-normal hover:bg-fg/5'
            }`}
          >
            <input
              type="radio"
              name="report-category"
              checked={category === item.id}
              onChange={() => {
                setCategory(item.id)
                setError(null)
              }}
              className="accent-brand"
            />
            <span className="min-w-0 flex-1">{item.label}</span>
          </label>
        ))}
      </fieldset>

      <label className="flex flex-col gap-1.5">
        <span className="text-ds-xs font-semibold uppercase tracking-wide text-muted">
          Detalhes adicionais
        </span>
        <textarea
          rows={3}
          maxLength={REPORT_MAX_DETAILS}
          value={details}
          onChange={(e) => {
            setDetails(e.target.value)
            if (error) setError(null)
          }}
          placeholder={
            category === 'other' ? 'Explique o motivo da denúncia' : 'Explique o que aconteceu (opcional)'
          }
          className="focus-ring w-full resize-none rounded-md border border-subtle bg-input px-3 py-2 text-ds-sm text-strong placeholder:text-faint"
        />
      </label>

      {error && (
        <p role="alert" className="text-ds-xs font-medium text-danger">
          {error}
        </p>
      )}

      <div className="flex flex-col-reverse gap-2 pt-1 sm:flex-row sm:justify-end">
        <Button type="button" variant="ghost" onClick={onClose} disabled={submitting}>
          Cancelar
        </Button>
        <Button type="submit" variant="danger" icon={FlagIcon} loading={submitting}>
          Enviar denúncia
        </Button>
      </div>
    </form>
  )
}

function ReportModal(): React.JSX.Element {
  const target = useReportModalStore((s) => s.target)
  const close = useReportModalStore((s) => s.close)
  return (
    <Modal open={Boolean(target)} title={target ? reportTitle(target) : ''} onClose={close}>
      {target ? <ReportModalBody target={target} onClose={close} /> : null}
    </Modal>
  )
}

export default ReportModal
