import { useState } from 'react'
import { StyleSheet, TextInput, View } from 'react-native'
import { colors, fontSize, MIN_TOUCH, radius, spacing, veil } from '../../../shared/theme/tokens'
import { Sheet } from '../../../shared/ui/sheet/Sheet'
import { SheetHeader } from '../../../shared/ui/sheet/SheetHeader'
import { EmojisTab } from './EmojisTab'
import { SuperReactionToggle } from './SuperReactionToggle'
import type { ReactionForm } from '../lib/reactions'
import { reactionToken } from '../../emojis/lib/customEmojiSections'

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
    <Sheet
      closeLabel={`Fechar ${title}`}
      onClose={onClose}
      height="60%"
      maxHeight={448}
      style={styles.sheet}
      header={<SheetHeader title={title}>{superReaction ? <SuperReactionToggle on={isSuper} onChange={setIsSuper} /> : null}</SheetHeader>}
    >
      <TextInput
        accessibilityLabel="Buscar emoji…"
        placeholder="Buscar emoji…"
        placeholderTextColor={colors.textFaint}
        value={search}
        onChangeText={setSearch}
        style={styles.search}
      />
      <View style={styles.content}>
        <EmojisTab
          search={search}
          serverId={serverId}
          allowExternal={allowExternal}
          onSelect={pick}
          onSelectCustom={customs ? (emoji) => pick(reactionToken(emoji.id)) : undefined}
        />
      </View>
    </Sheet>
  )
}

const styles = StyleSheet.create({
  sheet: { paddingHorizontal: spacing.md, gap: spacing.sm },
  search: {
    minHeight: MIN_TOUCH,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: veil(0.1),
    backgroundColor: colors.bgInput,
    color: colors.textStrong,
    fontSize: fontSize.sm,
    paddingHorizontal: spacing.md
  },
  content: { flex: 1 }
})
