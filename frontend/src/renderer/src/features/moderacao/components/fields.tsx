import { useId } from 'react'
import Button from '../../../shared/ui/Button'

interface Option<T> {
  value: T
  label: string
}

/** Opções em pílulas: uma só (radio) ou várias (checkbox). */
export function ChipsField<T extends string | number>({
  legend,
  options,
  selected,
  multiple = false,
  onToggle
}: {
  legend: string
  options: Option<T>[]
  selected: readonly T[]
  multiple?: boolean
  onToggle: (value: T) => void
}): React.JSX.Element {
  const name = useId()
  return (
    <fieldset className="flex min-w-0 flex-col gap-2">
      <legend className="mb-2 text-ds-sm font-medium text-normal">{legend}</legend>
      <div className="flex flex-wrap gap-2">
        {options.map((o) => (
          <label
            key={o.value}
            className="flex min-h-10 cursor-pointer items-center gap-2 rounded-full border border-normal px-3 text-ds-sm text-normal hover:bg-fg/5 has-checked:border-strong has-checked:bg-fg/10 has-checked:text-strong"
          >
            <input
              type={multiple ? 'checkbox' : 'radio'}
              name={name}
              checked={selected.includes(o.value)}
              className="focus-ring accent-[var(--text-strong)]"
              onChange={() => onToggle(o.value)}
            />
            {o.label}
          </label>
        ))}
      </div>
    </fieldset>
  )
}

export function TextAreaField({
  label,
  value,
  max,
  rows = 3,
  placeholder,
  onChange
}: {
  label: string
  value: string
  max: number
  rows?: number
  placeholder?: string
  onChange: (value: string) => void
}): React.JSX.Element {
  const id = useId()
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-ds-sm font-medium text-normal">
        {label}
      </label>
      <textarea
        id={id}
        value={value}
        maxLength={max}
        rows={rows}
        placeholder={placeholder}
        className="glass-input w-full resize-y"
        onChange={(e) => onChange(e.target.value)}
      />
      <span className="self-end text-ds-xs text-muted">
        {value.length}/{max}
      </span>
    </div>
  )
}

export function SelectField<T extends string>({
  label,
  value,
  options,
  onChange
}: {
  label: string
  value: T
  options: Option<T>[]
  onChange: (value: T) => void
}): React.JSX.Element {
  const id = useId()
  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      <label htmlFor={id} className="text-ds-sm font-medium text-normal">
        {label}
      </label>
      <select id={id} value={value} className="glass-input" onChange={(e) => onChange(e.target.value as T)}>
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </div>
  )
}

/** Moldura das ações da denúncia: título, campos, explicação e os botões. */
export function ActionForm({
  title,
  hint,
  submit,
  danger = false,
  busy,
  disabled = false,
  error,
  onCancel,
  onSubmit,
  children
}: {
  title: string
  hint: string
  submit: string
  danger?: boolean
  busy: boolean
  disabled?: boolean
  error?: string | null
  onCancel: () => void
  onSubmit: () => void
  children: React.ReactNode
}): React.JSX.Element {
  const titleId = useId()
  return (
    <form
      aria-labelledby={titleId}
      className="flex flex-col gap-4 rounded-lg border border-normal bg-tertiary p-4"
      onSubmit={(e) => {
        e.preventDefault()
        onSubmit()
      }}
    >
      <h3 id={titleId} className="text-ds-md font-semibold text-strong">
        {title}
      </h3>
      {children}
      <p className="text-ds-sm text-muted">{hint}</p>
      {error && (
        <p role="alert" className="text-ds-sm text-danger">
          {error}
        </p>
      )}
      <div className="flex flex-wrap justify-end gap-2">
        <Button type="button" variant="ghost" disabled={busy} onClick={onCancel}>
          Cancelar
        </Button>
        <Button type="submit" variant={danger ? 'danger' : 'contrast'} loading={busy} disabled={disabled}>
          {submit}
        </Button>
      </div>
    </form>
  )
}
