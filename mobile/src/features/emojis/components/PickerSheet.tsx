import type { ReactNode } from 'react'
import { StyleSheet, TextInput, View } from 'react-native'
import { colors, fontSize, MIN_TOUCH, radius, spacing, veil } from '../../../shared/theme/tokens'
import { Sheet } from '../../../shared/ui/sheet/Sheet'

interface PickerSheetProps {
  /** Texto do toque fora, que fecha. */
  closeLabel: string
  onClose: () => void
  /** Título ou abas, em cima da busca. */
  header: ReactNode
  search: string
  placeholder: string
  onSearch: (text: string) => void
  children: ReactNode
}

/** Folha de baixo dos seletores (emoji, GIF, figurinha), com a busca. */
export function PickerSheet({ closeLabel, onClose, header, search, placeholder, onSearch, children }: PickerSheetProps) {
  return (
    <Sheet closeLabel={closeLabel} onClose={onClose} height="65%" maxHeight={520} style={styles.sheet} header={header}>
      <TextInput
        accessibilityLabel={placeholder}
        placeholder={placeholder}
        placeholderTextColor={colors.textFaint}
        value={search}
        onChangeText={onSearch}
        autoCorrect={false}
        style={styles.search}
      />
      <View style={styles.content}>{children}</View>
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
    fontSize: fontSize.md,
    paddingHorizontal: spacing.md
  },
  content: { flex: 1 }
})
