import { useEffect, useRef, useState } from 'react'
import CloseButton from '../../../../shared/ui/CloseButton'
import { SearchField } from '../../../../shared/ui/SearchField'
import EmojiPickerGrid, { type EmojiPickMode } from '../../../emojis/components/EmojiPickerGrid'

/** O seletor de emoji aberto no meio do formulário: cabe em 360 px e não tapa o campo. */
export default function EmojiPanel({
  mode,
  serverId,
  customs = true,
  onPick,
  onClose
}: {
  mode: EmojiPickMode
  serverId?: string
  customs?: boolean
  onPick: (emoji: string) => void
  onClose: () => void
}): React.JSX.Element {
  const [search, setSearch] = useState('')
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => ref.current?.querySelector('input')?.focus(), [])
  return (
    <div
      ref={ref}
      role="group"
      aria-label="Escolher emoji"
      onKeyDown={(e) => {
        if (e.key !== 'Escape') return
        e.stopPropagation()
        onClose()
      }}
      className="flex h-72 min-w-0 flex-col gap-2 rounded-lg border border-subtle bg-floating p-2"
    >
      <div className="flex items-center gap-2">
        <div className="min-w-0 flex-1">
          <SearchField value={search} onChange={setSearch} placeholder="Buscar emoji…" />
        </div>
        <CloseButton label="Fechar emojis" onClick={onClose} />
      </div>
      <EmojiPickerGrid search={search} mode={mode} onPick={onPick} customs={customs} destination={{ serverId }} />
    </div>
  )
}
