import type { ReactNode } from 'react'
import { StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, spacing } from '../../../../shared/theme/tokens'
import { IconButton } from '../../../../shared/ui/IconButton'
import { KeyboardScreen } from '../../../../shared/ui/KeyboardScreen'

interface TeamScreenProps {
  title: string
  onBack: () => void
  /** Botão à direita do título. */
  right?: ReactNode
  children: ReactNode
}

/** Moldura das telas da área do time: voltar, título e o conteúdo (que cuida da própria rolagem). */
export function TeamScreen({ title, onBack, right, children }: TeamScreenProps) {
  return (
    <KeyboardScreen style={styles.screen}>
      <View style={styles.header}>
        <IconButton icon="arrow-back" label="Voltar" onPress={onBack} />
        <Text accessibilityRole="header" numberOfLines={1} style={styles.title}>
          {title}
        </Text>
        {right}
      </View>
      {children}
    </KeyboardScreen>
  )
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bgPrimary },
  header: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingHorizontal: spacing.sm },
  title: { flex: 1, color: colors.textStrong, fontSize: fontSize.lg, fontWeight: '700' }
})
