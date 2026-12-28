import { StyleSheet, View } from 'react-native'
import { spacing } from '../../../../shared/theme/tokens'
import { IconButton } from '../../../../shared/ui/IconButton'
import { SelectField } from '../../../../shared/ui/SelectField'
import { nextSort, sortParam, type TableSort } from '../../lib/tableSort'

export interface SortColumn<K extends string> {
  value: K
  label: string
  /** Coluna de texto: a primeira ordem é de A a Z. */
  text?: boolean
}

interface SortPickerProps<K extends string> {
  columns: readonly SortColumn<K>[]
  sort: TableSort<K>
  /** "coluna.asc" ou "coluna.desc". */
  onSort: (sort: string) => void
}

/** A ordem dos cartões: no computador se escolhe tocando no título da coluna. */
export function SortPicker<K extends string>({ columns, sort, onSort }: SortPickerProps<K>) {
  const pick = (value: string): void => {
    const column = columns.find((c) => c.value === value)
    if (column && column.value !== sort.key) onSort(sortParam(nextSort(sort, column.value, column.text ?? false)))
  }
  return (
    <View style={styles.row}>
      <View style={styles.field}>
        <SelectField label="Ordenar por" value={sort.key} options={columns.map(({ value, label }) => ({ value, label }))} onChange={pick} />
      </View>
      <IconButton icon={sort.dir === 'desc' ? 'arrow-down' : 'arrow-up'} label="Inverter a ordem" onPress={() => onSort(sortParam(nextSort(sort, sort.key, false)))} />
    </View>
  )
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'flex-end', gap: spacing.sm },
  field: { flex: 1, minWidth: 0 }
})
