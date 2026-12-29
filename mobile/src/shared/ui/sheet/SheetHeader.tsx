import { useEffect, useRef, type ReactNode } from 'react'
import { AccessibilityInfo, StyleSheet, Text, View, type TextInstance } from 'react-native'
import { colors, fontSize, MIN_TOUCH, spacing } from '../../theme/tokens'
import { IconButton } from '../IconButton'
import { SHEET_IN } from './useSheetMotion'

interface SheetHeaderProps {
  title: string
  /** Com ele, o X no canto. */
  onClose?: () => void
  /** Botões ao lado do título. */
  children?: ReactNode
}

/** Título da folha. O leitor de tela começa por ele: o que estava em foco ficou escondido embaixo. */
export function SheetHeader({ title, onClose, children }: SheetHeaderProps) {
  const text = useRef<TextInstance>(null)
  useEffect(() => {
    const timer = setTimeout(() => {
      if (text.current) AccessibilityInfo.sendAccessibilityEvent(text.current, 'focus')
    }, SHEET_IN.duration)
    return () => clearTimeout(timer)
  }, [])
  return (
    <View style={styles.header}>
      <Text ref={text} accessibilityRole="header" style={styles.title}>
        {title}
      </Text>
      {children}
      {onClose ? <IconButton icon="close" label="Fechar" onPress={onClose} /> : null}
    </View>
  )
}

const styles = StyleSheet.create({
  header: { minHeight: MIN_TOUCH, flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  title: { flex: 1, color: colors.textStrong, fontSize: fontSize.lg, fontWeight: '700' }
})
