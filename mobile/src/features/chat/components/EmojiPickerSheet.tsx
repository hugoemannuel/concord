import { useState } from 'react'
import { Modal, Pressable, StyleSheet, Text, TextInput, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { colors, fontSize, MIN_TOUCH, radius, spacing, veil } from '../../../shared/theme/tokens'
import { EmojisTab } from './EmojisTab'
import { SuperReactionToggle } from './SuperReactionToggle'
import type { ReactionForm } from '../lib/reactions'
import { reactionToken, type PickerEmoji } from '../../emojis/lib/customEmojiSections'

/** Seletor só de emojis (reagir a uma mensagem): a aba Emojis do seletor do chat, numa folha de baixo. */
interface EmojiPickerSheetProps {
  title: string
  /** Servidor do canal: os emojis dele vêm primeiro. */
  serverId?: string | null
  /** Emojis de outros servidores liberados (USE_EXTERNAL_EMOJIS no canal). */
  allowExternal?: boolean
  /** false: só os emojis comuns (onde os do servidor não são aceitos). */
  customs?: boolean
  /** Como o emoji personalizado volta; sem isto, no formato da reação (<:id>). */
  customToken?: (emoji: PickerEmoji) => string
  /** Na mensagem: mostra o botão "Super" (`initial`: já ligado). */
  superReaction?: { initial: boolean }
  onSelect: (emoji: string, form: ReactionForm) => void
  onClose: () => void
}

export function EmojiPickerSheet({ title, serverId, allowExternal, customs = true, customToken = (emoji) => reactionToken(emoji.id), superReaction, onSelect, onClose }: EmojiPickerSheetProps) {
  const [search, setSearch] = useState('')
  const [isSuper, setIsSuper] = useState(superReaction?.initial ?? false)
  const pick = (emoji: string) => {
    onClose()
    onSelect(emoji, isSuper ? 'super' : 'normal')
  }
  const { bottom } = useSafeAreaInsets()
  return (
    <Modal visible transparent animationType="slide" onRequestClose={onClose} statusBarTranslucent>
      <Pressable style={styles.backdrop} onPress={onClose} accessibilityLabel={`Fechar ${title}`} />
      <View style={[styles.sheet, { paddingBottom: Math.max(spacing.md, bottom) }]}>
        <View style={styles.header}>
          <Text accessibilityRole="header" style={styles.title}>
            {title}
          </Text>
          {superReaction ? <SuperReactionToggle on={isSuper} onChange={setIsSuper} /> : null}
        </View>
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
            onSelectCustom={customs ? (emoji) => pick(customToken(emoji)) : undefined}
          />
        </View>
      </View>
    </Modal>
  )
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)' },
  sheet: {
    height: '60%',
    maxHeight: 448,
    backgroundColor: colors.bgFloating,
    borderTopLeftRadius: 16,
    borderTopRightRadius: 16,
    borderWidth: 1,
    borderColor: veil(0.1),
    padding: spacing.md,
    gap: spacing.sm
  },
  header: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  title: { flex: 1, color: colors.textStrong, fontSize: fontSize.md, fontWeight: '700' },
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
