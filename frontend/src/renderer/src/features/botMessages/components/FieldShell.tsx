import type { ReactNode } from 'react'

/** Rótulo, "obrigatório", o campo, a ajuda e o erro: a moldura dos campos de modal e de comando. */
export default function FieldShell({
  id,
  label,
  required,
  help,
  error,
  group = false,
  children
}: {
  id: string
  label: string
  required?: boolean
  help?: string
  error?: string
  /** O campo é um grupo de botões: o rótulo não aponta para um campo só. */
  group?: boolean
  children: ReactNode
}): React.JSX.Element {
  const Label = group ? 'span' : 'label'
  return (
    <div className="flex min-w-0 flex-col gap-1">
      <Label
        id={`${id}-rotulo`}
        {...(group ? {} : { htmlFor: id })}
        className="flex min-w-0 flex-wrap items-baseline gap-x-2 text-ds-sm font-medium text-strong"
      >
        <span className="min-w-0 break-words">{label}</span>
        {required && <span className="text-ds-xs font-normal text-muted">obrigatório</span>}
      </Label>
      {children}
      {error && (
        <p id={`${id}-erro`} className="text-ds-xs text-danger">
          {error}
        </p>
      )}
      {help && (
        <p id={`${id}-ajuda`} className="break-words text-ds-xs text-muted">
          {help}
        </p>
      )}
    </div>
  )
}
