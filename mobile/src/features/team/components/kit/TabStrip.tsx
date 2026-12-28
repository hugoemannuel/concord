import { useEffect, useRef, type ComponentRef } from 'react'
import { Pressable, ScrollView, StyleSheet, Text } from 'react-native'
import { colors, fontSize, MIN_TOUCH, radius, spacing } from '../../../../shared/theme/tokens'

interface TabStripProps<T extends string> {
  /** Nome da faixa para o leitor de tela. */
  label: string
  tabs: readonly { id: T; label: string }[]
  active: T
  onSelect: (id: T) => void
  /** Dentro de um conteúdo com margem: a faixa vai até a borda da tela, e a primeira aba fica alinhada com o texto. */
  bleed?: boolean
}

/** Abas numa faixa que rola para o lado; a escolhida sempre fica à vista. */
export function TabStrip<T extends string>({ label, tabs, active, onSelect, bleed = false }: TabStripProps<T>) {
  const scroller = useRef<ComponentRef<typeof ScrollView>>(null)
  const places = useRef<Partial<Record<T, number>>>({})
  const show = (id: T): void => {
    const x = places.current[id]
    if (x !== undefined) scroller.current?.scrollTo({ x: Math.max(0, x - spacing.xxl), animated: true })
  }
  useEffect(() => show(active), [active])

  return (
    <ScrollView
      ref={scroller}
      horizontal
      showsHorizontalScrollIndicator={false}
      accessibilityRole="tablist"
      accessibilityLabel={label}
      style={[styles.strip, bleed && styles.bleed]}
      contentContainerStyle={styles.tabs}
      keyboardShouldPersistTaps="handled"
    >
      {tabs.map((t) => {
        const selected = t.id === active
        return (
          <Pressable
            key={t.id}
            accessibilityRole="tab"
            accessibilityLabel={t.label}
            accessibilityState={{ selected }}
            onLayout={(e) => {
              places.current[t.id] = e.nativeEvent.layout.x
              if (selected) show(t.id)
            }}
            onPress={() => onSelect(t.id)}
            style={[styles.tab, selected && styles.tabOn]}
          >
            <Text style={[styles.label, selected && styles.labelOn]}>{t.label}</Text>
          </Pressable>
        )
      })}
    </ScrollView>
  )
}

const styles = StyleSheet.create({
  strip: { flexGrow: 0 },
  bleed: { marginHorizontal: -spacing.lg },
  tabs: { gap: spacing.xs, paddingHorizontal: spacing.lg, paddingVertical: spacing.xs },
  tab: { minHeight: MIN_TOUCH, justifyContent: 'center', paddingHorizontal: spacing.md, borderRadius: radius.pill },
  tabOn: { backgroundColor: colors.bgAccent },
  label: { color: colors.textMuted, fontSize: fontSize.sm, fontWeight: '600' },
  labelOn: { color: colors.textStrong }
})
