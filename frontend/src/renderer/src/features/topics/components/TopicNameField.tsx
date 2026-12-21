import { useId } from 'react'
import Input from '../../../shared/ui/Input'
import type { ArchiveMinutes } from '../api/topics'
import { ARCHIVE_OPTIONS, TOPIC_NAME_MAX } from '../lib/topicRules'

export function TopicNameField({
  label,
  value,
  placeholder,
  onChange
}: {
  label: string
  value: string
  placeholder?: string
  onChange: (value: string) => void
}): React.JSX.Element {
  const id = useId()
  return (
    <div>
      <label htmlFor={id} className="mb-1 block text-ds-sm font-medium text-muted">
        {label}
      </label>
      <Input
        id={id}
        value={value}
        placeholder={placeholder}
        maxLength={TOPIC_NAME_MAX}
        autoFocus
        onChange={(e) => onChange(e.target.value)}
      />
    </div>
  )
}

/** Quanto tempo parado até sair da lista de ativos. */
export function TopicArchiveField({
  value,
  onChange
}: {
  value: ArchiveMinutes
  onChange: (value: ArchiveMinutes) => void
}): React.JSX.Element {
  const id = useId()
  return (
    <div>
      <label htmlFor={id} className="mb-1 block text-ds-sm font-medium text-muted">
        Arquivar depois de parado por
      </label>
      <select
        id={id}
        value={value}
        aria-describedby={`${id}-hint`}
        onChange={(e) => onChange(Number(e.target.value) as ArchiveMinutes)}
        className="focus-ring min-h-10 w-full rounded-md border border-subtle bg-secondary px-3 py-2 text-ds-md text-normal"
      >
        {ARCHIVE_OPTIONS.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
      <p id={`${id}-hint`} className="mt-1 text-ds-xs text-muted">
        Arquivado, ele sai da barra de canais e volta quando alguém escrever.
      </p>
    </div>
  )
}
