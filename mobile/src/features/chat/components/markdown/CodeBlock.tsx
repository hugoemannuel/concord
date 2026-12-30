import { Ionicons } from '@expo/vector-icons'
import * as Clipboard from 'expo-clipboard'
import { useEffect, useState } from 'react'
import { Pressable, StyleSheet, Text, View } from 'react-native'
import { showToast } from '../../../../shared/store/toastStore'
import { colors, fontSize, MIN_TOUCH, radius, spacing } from '../../../../shared/theme/tokens'
import { SideScroll } from '../../../../shared/ui/SideScroll'
import { MONO } from './MarkdownInline'

/** Tempo do "Copiado" no botão antes de voltar a "Copiar código". */
const COPIED_MS = 2000

/** Bloco de código: rola para o lado em vez de quebrar a linha e tem o botão de copiar, como no desktop. */
export function CodeBlock({ text }: { text: string }) {
  const [copied, setCopied] = useState(false)
  useEffect(() => {
    if (!copied) return
    const timer = setTimeout(() => setCopied(false), COPIED_MS)
    return () => clearTimeout(timer)
  }, [copied])
  const copy = (): void => {
    Clipboard.setStringAsync(text).then(
      () => setCopied(true),
      () => showToast('Não foi possível copiar.', 'error')
    )
  }
  return (
    <View style={styles.block}>
      <SideScroll contentContainerStyle={styles.inner}>
        <Text selectable style={styles.text}>
          {text}
        </Text>
      </SideScroll>
      <Pressable accessibilityRole="button" accessibilityLabel={copied ? 'Copiado' : 'Copiar código'} onPress={copy} style={({ pressed }) => [styles.copy, pressed && styles.pressed]}>
        <Ionicons name={copied ? 'checkmark' : 'copy-outline'} size={18} color={copied ? colors.textPositive : colors.interactiveNormal} />
      </Pressable>
    </View>
  )
}

const styles = StyleSheet.create({
  // O botão fica fora da rolagem: nunca cobre o código.
  block: { flexDirection: 'row', marginVertical: spacing.xs, borderRadius: radius.md, borderWidth: 1, borderColor: colors.borderSubtle, backgroundColor: colors.bgTertiary, overflow: 'hidden' },
  inner: { padding: spacing.sm },
  text: { fontFamily: MONO, fontSize: fontSize.sm, lineHeight: 20, color: colors.textNormal },
  copy: { width: MIN_TOUCH, minHeight: MIN_TOUCH, alignItems: 'center', justifyContent: 'center', borderLeftWidth: 1, borderLeftColor: colors.borderSubtle },
  pressed: { backgroundColor: colors.bgAccent }
})
