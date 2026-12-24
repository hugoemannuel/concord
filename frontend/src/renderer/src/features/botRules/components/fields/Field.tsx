import { useId, type ReactNode } from 'react'

export interface FieldIds {
  id: string
  'aria-invalid': true | undefined
  'aria-describedby': string | undefined
}

/** Rótulo, campo, ajuda e erro. `children` recebe os atributos do campo. */
export default function Field({
  label,
  hint,
  error,
  children
}: {
  label: string
  hint?: ReactNode
  error?: string
  children: (ids: FieldIds) => ReactNode
}): React.JSX.Element {
  const id = useId()
  const described = [error && `${id}-erro`, hint && `${id}-ajuda`].filter(Boolean).join(' ')
  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      <label htmlFor={id} className="text-ds-sm font-medium text-strong">
        {label}
      </label>
      {children({ id, 'aria-invalid': error ? true : undefined, 'aria-describedby': described || undefined })}
      {error && (
        <p id={`${id}-erro`} className="text-ds-xs text-danger">
          {error}
        </p>
      )}
      {hint && (
        <p id={`${id}-ajuda`} className="text-ds-xs text-muted">
          {hint}
        </p>
      )}
    </div>
  )
}
