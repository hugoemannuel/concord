import { useId } from 'react'
import CloseButton from '../../../shared/ui/CloseButton'
import { SearchIcon } from '../../../shared/ui/icons'

interface MemberFilterInputProps {
  value: string
  onChange: (value: string) => void
}

/** Campo de filtro no topo da lista de membros do servidor (sidebar e gaveta). */
function MemberFilterInput({ value, onChange }: MemberFilterInputProps): React.JSX.Element {
  const id = useId()
  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>): void => {
    if (e.key === 'Escape' && value) {
      e.stopPropagation()
      onChange('')
    }
  }

  return (
    <div className="relative flex min-h-10 items-center gap-1.5 rounded-lg border border-subtle bg-input px-2.5 transition-colors focus-within:border-brand/60 lg:min-h-8">
      <label htmlFor={id} className="sr-only">
        Filtrar membros
      </label>
      <SearchIcon size={16} className="shrink-0 text-muted" />
      <input
        id={id}
        type="text"
        role="searchbox"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={handleKeyDown}
        placeholder="Filtrar membros"
        autoComplete="off"
        spellCheck={false}
        className="min-w-0 flex-1 bg-transparent text-ds-sm text-strong outline-none placeholder:text-faint focus:placeholder:text-muted"
      />
      {value && (
        <CloseButton
          size="xs"
          label="Limpar filtro de membros"
          onClick={() => onChange('')}
        />
      )}
    </div>
  )
}

export default MemberFilterInput
