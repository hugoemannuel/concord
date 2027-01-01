import { useCallback, useMemo, useRef, useState, type ReactNode } from 'react'
import { FlatList, StyleSheet, Text, useWindowDimensions, View } from 'react-native'
import { colors, fontSize, spacing } from '../../../shared/theme/tokens'
import { pickerRows, rowLayouts, sectionAt, sectionOffset, type PickerRow, type PickerSection } from '../lib/pickerRows'
import { PickerRail, type PickerRailEntry } from './PickerRail'

interface PickerListProps<T> {
  sections: PickerSection<T>[]
  rail: PickerRailEntry[]
  /** Quantos por linha e a altura de uma linha. */
  columns: number
  itemHeight: number
  keyOf: (item: T) => string
  renderItem: (item: T) => ReactNode
}

interface RowProps<T> extends Pick<PickerListProps<T>, 'columns' | 'keyOf' | 'renderItem'> {
  row: PickerRow<T>
  height: number
}

function Row<T>({ row, height, columns, keyOf, renderItem }: RowProps<T>) {
  if (row.kind === 'header') {
    return (
      <View style={[styles.header, { height }]}>
        <Text accessibilityRole="header" numberOfLines={1} style={styles.title}>
          {row.text}
        </Text>
      </View>
    )
  }
  if (row.kind === 'empty') {
    return (
      <View style={{ height }}>
        <Text style={styles.empty}>{row.text}</Text>
      </View>
    )
  }
  return (
    <View style={[styles.items, { height }]}>
      {row.items.map((item) => (
        <View key={keyOf(item)} style={{ width: `${100 / columns}%` }}>
          {renderItem(item)}
        </View>
      ))}
    </View>
  )
}

/** Lista do seletor: o trilho em cima e as seções embaixo. Só monta (e só baixa) o que está perto da tela. */
export function PickerList<T>({ sections, rail, columns, itemHeight, keyOf, renderItem }: PickerListProps<T>) {
  const { fontScale } = useWindowDimensions()
  const list = useRef<FlatList<PickerRow<T>>>(null)
  const rows = useMemo(() => pickerRows(sections, columns), [sections, columns])
  const heights = useMemo(() => ({ header: 32 * fontScale, empty: 40 * fontScale, items: itemHeight }), [fontScale, itemHeight])
  const layouts = useMemo(() => rowLayouts(rows, heights), [rows, heights])
  const [top, setTop] = useState<string>()

  const renderRow = useCallback(
    ({ item }: { item: PickerRow<T> }) => <Row row={item} height={heights[item.kind]} columns={columns} keyOf={keyOf} renderItem={renderItem} />,
    [heights, columns, keyOf, renderItem]
  )
  const jump = (section: string): void => {
    setTop(section)
    list.current?.scrollToOffset({ offset: sectionOffset(rows, layouts, section), animated: false })
  }

  return (
    <>
      {rail.length > 1 ? <PickerRail entries={rail} active={railEntryOf(rail, top ?? rows[0]?.section)} onJump={jump} /> : null}
      <FlatList
        ref={list}
        data={rows}
        keyExtractor={(row) => row.key}
        renderItem={renderRow}
        getItemLayout={(_, index) => layouts[index]}
        onScroll={(e) => setTop(sectionAt(rows, layouts, e.nativeEvent.contentOffset.y))}
        scrollEventThrottle={100}
        initialNumToRender={12}
        windowSize={5}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        style={styles.list}
      />
    </>
  )
}

/** As categorias dos emojis padrão dividem um atalho só: vale o último que vem antes da seção. */
function railEntryOf(rail: PickerRailEntry[], section: string | undefined): string | undefined {
  if (!section || rail.some((e) => e.section === section)) return section
  return rail.at(-1)?.section
}

const styles = StyleSheet.create({
  list: { flex: 1 },
  header: { justifyContent: 'center' },
  title: { color: colors.textSecondary, fontSize: fontSize.xs, fontWeight: '700' },
  empty: { color: colors.textFaint, fontSize: fontSize.sm, paddingVertical: spacing.xs },
  items: { flexDirection: 'row' }
})
