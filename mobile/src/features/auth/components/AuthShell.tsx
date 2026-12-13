import type { ReactNode } from 'react'
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { night } from '../../../shared/theme/tokens'
import { AuthScene } from './AuthScene'

interface AuthShellProps {
  children: ReactNode
  /** Brilho da luminária, de 0 a 1 (lib/authScene: lampLevel). */
  light: number
  shake?: boolean
  note?: string
}

/** Largura máxima da folha no tablet (a cena continua na tela toda). */
const SHEET_MAX = 520

/**
 * Casca das telas de conta: a cena da luminária no topo e o formulário numa
 * folha que sobe de baixo. O teclado não cobre o campo focado.
 */
export function AuthShell({ children, light, shake, note }: AuthShellProps) {
  const { width } = useWindowDimensions()
  return (
    <SafeAreaView style={styles.safe} edges={['top', 'left', 'right']}>
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
        <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled" bounces={false}>
          <AuthScene width={width} light={light} shake={shake} note={note} />
          <View style={styles.sheet}>{children}</View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  )
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: night.bg },
  flex: { flex: 1 },
  scroll: { flexGrow: 1 },
  sheet: {
    flexGrow: 1,
    width: '100%',
    maxWidth: SHEET_MAX,
    alignSelf: 'center',
    gap: 16,
    paddingHorizontal: 22,
    paddingTop: 22,
    paddingBottom: 32,
    backgroundColor: night.card,
    borderTopWidth: 2,
    borderTopColor: night.frame,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28
  }
})
