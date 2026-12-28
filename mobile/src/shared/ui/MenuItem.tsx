import { Ionicons } from '@expo/vector-icons'
import type { ReactNode } from 'react'
import { Pressable, StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, MIN_TOUCH, radius, spacing } from '../theme/tokens'

export type MenuIcon = keyof typeof Ionicons.glyphMap

interface MenuItemProps {
  icon: MenuIcon
  label: string
  tone?: 'brand' | 'danger'
  disabled?: boolean
  /** Item de ligar e desligar. */
  checked?: boolean
  onPress: () => void
}

/** Uma opção de menu numa folha (o item dos menus de contexto do desktop): texto à esquerda, ícone à direita. */
export function MenuItem({ icon, label, tone, disabled = false, checked, onPress }: MenuItemProps) {
  const color = tone === 'danger' ? colors.textDanger : tone === 'brand' ? colors.textBrand : colors.textNormal
  return (
    <Pressable
      accessibilityRole="menuitem"
      accessibilityLabel={label}
      accessibilityState={{ disabled, checked }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [styles.item, pressed && styles.pressed, disabled && styles.disabled]}
    >
      <Text style={[styles.label, { color }]}>{label}</Text>
      <Ionicons name={icon} size={18} color={color} />
    </Pressable>
  )
}

/** O bloco arredondado que agrupa os itens de um menu. */
export function MenuList({ children, label }: { children: ReactNode; label?: string }) {
  return (
    <View accessibilityRole="menu" accessibilityLabel={label} style={styles.list}>
      {children}
    </View>
  )
}

const styles = StyleSheet.create({
  list: { borderRadius: radius.md, overflow: 'hidden', backgroundColor: colors.bgInput },
  item: { minHeight: MIN_TOUCH + 8, flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingHorizontal: spacing.lg },
  pressed: { backgroundColor: colors.bgAccent },
  disabled: { opacity: 0.5 },
  label: { flex: 1, fontSize: fontSize.md, fontWeight: '500' }
})
