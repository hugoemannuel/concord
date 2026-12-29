import { useEffect, useRef } from 'react'
import { Pressable, ScrollView, StyleSheet, Text, View, type ScrollViewInstance } from 'react-native'
import { colors, fontSize, MIN_TOUCH, radius, spacing, veil } from '../../../shared/theme/tokens'
import type { ProposalStatus } from '../api/proposals'
import { COLUMN_TONE, type BoardColumnView } from '../lib/boardView'

interface ColumnTabsProps {
  columns: BoardColumnView[]
  active: ProposalStatus
  onSelect: (index: number) => void
}

/** As colunas do quadro em abas que rolam para o lado, com a cor e a contagem de cada uma. */
export function ColumnTabs({ columns, active, onSelect }: ColumnTabsProps) {
  const scroll = useRef<ScrollViewInstance>(null)
  const offsets = useRef<Partial<Record<ProposalStatus, number>>>({})
  // Arrastou o quadro: a aba da coluna que apareceu entra na tela.
  useEffect(() => {
    scroll.current?.scrollTo({ x: Math.max(0, (offsets.current[active] ?? 0) - spacing.lg), animated: true })
  }, [active])
  return (
    <ScrollView ref={scroll} horizontal accessibilityRole="tablist" accessibilityLabel="Colunas do quadro" showsHorizontalScrollIndicator={false} style={styles.scroll} contentContainerStyle={styles.tabs}>
      {columns.map((c, i) => {
        const selected = c.status === active
        return (
          <Pressable
            key={c.status}
            accessibilityRole="tab"
            accessibilityLabel={`${c.title}, ${c.cards.length}`}
            accessibilityState={{ selected }}
            onPress={() => onSelect(i)}
            onLayout={(e) => {
              offsets.current[c.status] = e.nativeEvent.layout.x
            }}
            style={[styles.tab, selected && styles.tabOn]}
          >
            <View style={[styles.dot, { backgroundColor: COLUMN_TONE[c.status] }]} />
            <Text style={[styles.label, selected && styles.labelOn]}>{c.title}</Text>
            <Text style={styles.count}>{c.cards.length}</Text>
          </Pressable>
        )
      })}
    </ScrollView>
  )
}

const styles = StyleSheet.create({
  scroll: { flexGrow: 0 },
  tabs: { gap: spacing.sm, paddingHorizontal: spacing.lg },
  tab: { minHeight: MIN_TOUCH, flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingHorizontal: spacing.md, borderRadius: radius.md, borderWidth: 1, borderColor: 'transparent', backgroundColor: colors.bgTertiary },
  tabOn: { backgroundColor: colors.bgAccent, borderColor: colors.borderNormal },
  dot: { width: 8, height: 8, borderRadius: 4 },
  label: { color: colors.textMuted, fontSize: fontSize.sm, fontWeight: '600' },
  labelOn: { color: colors.textStrong },
  count: { paddingHorizontal: 6, borderRadius: radius.pill, overflow: 'hidden', backgroundColor: veil(0.1), color: colors.textSecondary, fontSize: fontSize.xs, fontWeight: '600' }
})
