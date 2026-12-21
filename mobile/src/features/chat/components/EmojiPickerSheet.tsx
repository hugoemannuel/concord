import { useState } from 'react'
import { Modal, Pressable, StyleSheet, Text, TextInput, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { colors, fontSize, MIN_TOUCH, radius, spacing } from '../../../shared/theme/tokens'
import { EmojisTab } from './EmojisTab'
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
  onSelect: (emoji: string) => void
  onClose: () => void
}

export function EmojiPickerSheet({ title, serverId, allowExternal, customs = true, onSelect, onClose }: EmojiPickerSheetProps) {
  const [search, setSearch] = useState('')
  const { bottom } = useSafeAreaInsets()
  return (
    <Modal visible transparent animationType="slide" onRequestClose={onClose} statusBarTranslucent>
      <Pressable style={styles.backdrop} onPress={onClose} accessibilityLabel={`Fechar ${title}`} />
      <View style={[styles.sheet, { paddingBottom: Math.max(spacing.md, bottom) }]}>
        <Text accessibilityRole="header" style={styles.title}>
          {title}
        </Text>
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
            onSelect={(emoji) => {
              onClose()
              onSelect(emoji)
            }}
            onSelectCustom={
              customs
                ? (emoji) => {
                    onClose()
                    onSelect(reactionToken(emoji.id))
                  }
                : undefined
            }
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
    backgroundColor: '#14161a',
    borderTopLeftRadius: 16,
    borderTopRightRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
    padding: spacing.md,
    gap: spacing.sm
  },
  title: { color: colors.textStrong, fontSize: fontSize.md, fontWeight: '700' },
  search: {
    minHeight: MIN_TOUCH,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
    backgroundColor: 'rgba(0,0,0,0.4)',
    color: colors.white,
    fontSize: fontSize.sm,
    paddingHorizontal: spacing.md
  },
  content: { flex: 1 }
})
