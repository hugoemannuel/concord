import Field from './Field'

interface Option {
  id: string
  name: string
}

/** Escolher um canal ou um cargo do servidor. O que não está nele continua na lista, com o aviso. */
export default function PlaceSelect({
  label,
  kind,
  options,
  value,
  error,
  hint,
  onChange
}: {
  label: string
  kind: 'channel' | 'role'
  options: Option[]
  value: string
  error?: string
  hint?: string
  onChange: (id: string) => void
}): React.JSX.Element {
  const known = options.some((o) => o.id === value)
  const mark = kind === 'channel' ? '#' : ''
  return (
    <Field label={label} error={error} hint={hint}>
      {(ids) => (
        <select {...ids} value={value} onChange={(e) => onChange(e.target.value)} className="glass-input">
          {!value && <option value="">{kind === 'channel' ? 'Escolha um canal' : 'Escolha um cargo'}</option>}
          {value && !known && (
            <option value={value}>{kind === 'channel' ? 'Canal de outro servidor ou apagado' : 'Cargo de outro servidor ou apagado'}</option>
          )}
          {options.map((o) => (
            <option key={o.id} value={o.id}>
              {mark}
              {o.name}
            </option>
          ))}
        </select>
      )}
    </Field>
  )
}
