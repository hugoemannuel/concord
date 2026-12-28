import type { ReactNode } from 'react'
import { ScrollView, StyleSheet, Text, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { colors, fontSize, spacing } from '../../../shared/theme/tokens'

interface GuestCardProps {
  title?: string
  children: ReactNode
}

/** Tela com um cartão no meio: o convite, o fim da visita e o link que não vale. Rola com letra grande ou teclado. */
export function GuestCard({ title, children }: GuestCardProps) {
  return (
    <SafeAreaView style={styles.screen}>
      <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
        <View style={styles.card}>
          {title ? (
            <Text accessibilityRole="header" style={styles.title}>
              {title}
            </Text>
          ) : null}
          {children}
        </View>
      </ScrollView>
    </SafeAreaView>
  )
}

/** Um parágrafo do cartão. */
export function GuestText({ children }: { children: ReactNode }) {
  return <Text style={styles.text}>{children}</Text>
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bgPrimary },
  scroll: { flexGrow: 1, alignItems: 'center', justifyContent: 'center', padding: spacing.xl },
  card: { width: '100%', maxWidth: 420, gap: spacing.md },
  title: { color: colors.textStrong, fontSize: fontSize.xl, fontWeight: '700', textAlign: 'center' },
  text: { color: colors.textSecondary, fontSize: fontSize.sm, textAlign: 'center' }
})
