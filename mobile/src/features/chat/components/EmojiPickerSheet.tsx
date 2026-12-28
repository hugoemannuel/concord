import { useState } from 'react'
import { SheetHeader } from '../../../shared/ui/sheet/SheetHeader'
import { PickerSheet } from '../../emojis/components/PickerSheet'
import { reactionToken } from '../../emojis/lib/customEmoji'
import { EmojisTab } from './EmojisTab'
import { SuperReactionToggle } from './SuperReactionToggle'
import type { ReactionForm } from '../lib/reactions'

/** Seletor só de emojis (reagir a uma mensagem): a aba Emojis do seletor do chat, numa folha de baixo. */
interface EmojiPickerSheetProps {
  title: string
  /** Servidor do canal: os emojis dele vêm primeiro. */
  serverId?: string | null
  /** Emojis de outros servidores liberados (USE_EXTERNAL_EMOJIS no canal). */
  allowExternal?: boolean
  /** false: só os emojis comuns (onde os do servidor não são aceitos). */
  customs?: boolean
  /** Na mensagem: mostra o botão "Super" (`initial`: já ligado). */
  superReaction?: { initial: boolean }
  onSelect: (emoji: string, form: ReactionForm) => void
  onClose: () => void
}

export function EmojiPickerSheet({ title, serverId, allowExternal, customs = true, superReaction, onSelect, onClose }: EmojiPickerSheetProps) {
  const [search, setSearch] = useState('')
  const [isSuper, setIsSuper] = useState(superReaction?.initial ?? false)
  const pick = (emoji: string) => {
    onClose()
    onSelect(emoji, isSuper ? 'super' : 'normal')
  }
  return (
    <PickerSheet
      closeLabel={`Fechar ${title}`}
      onClose={onClose}
      search={search}
      placeholder="Buscar emoji…"
      onSearch={setSearch}
      header={<SheetHeader title={title}>{superReaction ? <SuperReactionToggle on={isSuper} onChange={setIsSuper} /> : null}</SheetHeader>}
    >
      <EmojisTab
        search={search}
        serverId={serverId}
        allowExternal={allowExternal}
        onSelect={pick}
        onSelectCustom={customs ? (emoji) => pick(reactionToken(emoji.id)) : undefined}
      />
    </PickerSheet>
  )
}
