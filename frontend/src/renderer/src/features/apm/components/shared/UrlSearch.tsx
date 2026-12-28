import { useState } from 'react'
import { SearchField } from '../../../../shared/ui/SearchField'

/**
 * Busca guardada na URL. O roteador atualiza o endereço sem pressa, então o que
 * a pessoa digita fica aqui até ele alcançar: sem isso, letras digitadas rápido
 * se perderiam.
 */
export function UrlSearch({
  value,
  onChange,
  placeholder
}: {
  value: string
  onChange: (value: string) => void
  placeholder: string
}): React.JSX.Element {
  const [typed, setTyped] = useState<string | null>(null)
  if (typed !== null && typed === value) setTyped(null)
  return (
    <SearchField
      value={typed ?? value}
      placeholder={placeholder}
      onChange={(next) => {
        setTyped(next)
        onChange(next)
      }}
    />
  )
}
