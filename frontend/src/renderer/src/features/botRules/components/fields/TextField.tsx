import type { InputHTMLAttributes, ReactNode } from 'react'
import Field from './Field'

interface TextFieldProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'onChange' | 'value'> {
  label: string
  value: string
  hint?: ReactNode
  error?: string
  onChange: (value: string) => void
}

/** Campo de uma linha. */
export default function TextField({ label, value, hint, error, onChange, ...props }: TextFieldProps): React.JSX.Element {
  return (
    <Field label={label} hint={hint} error={error}>
      {(ids) => (
        <input {...props} {...ids} value={value} onChange={(e) => onChange(e.target.value)} className="glass-input" />
      )}
    </Field>
  )
}
