import { ChoiceField } from './ChoiceField'

interface PlaceSelectProps {
  label: string
  kind: 'channel' | 'role'
  options: { id: string; name: string }[]
  value: string
  error?: string
  onChange: (id: string) => void
}

const TEXT = {
  channel: { none: 'Escolha um canal', lost: 'Canal de outro servidor ou apagado', mark: '#' },
  role: { none: 'Escolha um cargo', lost: 'Cargo de outro servidor ou apagado', mark: '' }
}

/** Escolher um canal ou um cargo do servidor. O que não está nele continua na lista, com o aviso. */
export function PlaceSelect({ label, kind, options, value, error, onChange }: PlaceSelectProps) {
  const { none, lost, mark } = TEXT[kind]
  const known = options.some((o) => o.id === value)
  const items = options.map((o) => ({ value: o.id, label: mark + o.name }))
  return <ChoiceField label={label} options={value && !known ? [{ value, label: lost }, ...items] : items} value={value || null} placeholder={none} error={error} onChange={onChange} />
}
