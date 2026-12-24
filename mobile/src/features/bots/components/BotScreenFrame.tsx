import type { ReactNode } from 'react'
import { ScrollView, StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, MAX_CONTENT_WIDTH, spacing } from '../../../shared/theme/tokens'
import { IconButton } from '../../../shared/ui/IconButton'
import { KeyboardScreen } from '../../../shared/ui/KeyboardScreen'

/** Tela cheia com voltar e título; o conteúdo rola e o teclado não cobre o campo. */
export function BotScreenFrame({ title, onBack, children }: { title: string; onBack: () => void; children: ReactNode }) {
  return (
    <KeyboardScreen style={styles.screen}>
      <View style={styles.header}>
        <IconButton icon="arrow-back" label="Voltar" onPress={onBack} />
        <Text accessibilityRole="header" numberOfLines={1} style={styles.title}>
          {title}
        </Text>
      </View>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        {children}
      </ScrollView>
    </KeyboardScreen>
  )
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bgPrimary },
  header: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingHorizontal: spacing.sm },
  title: { flex: 1, color: colors.textStrong, fontSize: fontSize.lg, fontWeight: '700' },
  content: { width: '100%', maxWidth: MAX_CONTENT_WIDTH, alignSelf: 'center', gap: spacing.lg, padding: spacing.lg }
})
