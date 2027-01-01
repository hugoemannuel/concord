import { StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, radius, spacing } from '../../../shared/theme/tokens'
import { Fold } from '../../../shared/ui/Fold'
import { SideScroll } from '../../../shared/ui/SideScroll'

interface StatsTableProps {
  /** O botão que abre a tabela. */
  summary: string
  label: string
  head: string[]
  /** As linhas; a primeira célula diz de que é a linha (o dia, o horário). */
  rows: string[][]
}

/** O leitor de tela lê a linha inteira, com o nome de cada coluna. */
const rowLabel = (head: string[], [first, ...values]: string[]): string => [first, ...values.map((value, i) => `${head[i + 1]}: ${value}`)].join(', ')

/** Os mesmos números do gráfico, em tabela, para quem não vê (ou não quer) o desenho. Larga demais, rola para o lado. */
export function StatsTable({ summary, label, head, rows }: StatsTableProps) {
  return (
    <Fold title={summary}>
      <SideScroll showsHorizontalScrollIndicator accessibilityLabel={label} style={styles.box} contentContainerStyle={styles.content}>
        <View style={styles.table}>
          <View style={[styles.row, styles.head]}>
            {head.map((title) => (
              <Text key={title} style={[styles.cell, styles.title]}>
                {title}
              </Text>
            ))}
          </View>
          {rows.map((row) => (
            <View key={row[0]} accessible accessibilityLabel={rowLabel(head, row)} style={styles.row}>
              {row.map((value, i) => (
                <Text key={head[i]} style={[styles.cell, i === 0 && styles.first]}>
                  {value}
                </Text>
              ))}
            </View>
          ))}
        </View>
      </SideScroll>
    </Fold>
  )
}

const styles = StyleSheet.create({
  box: { marginTop: spacing.xs, borderRadius: radius.md, borderWidth: 1, borderColor: colors.borderSubtle },
  content: { flexGrow: 1 },
  table: { flexGrow: 1 },
  row: { flexDirection: 'row', borderTopWidth: 1, borderTopColor: colors.borderSubtle },
  head: { borderTopWidth: 0, backgroundColor: colors.bgSurface },
  cell: { flexGrow: 1, flexBasis: 104, paddingHorizontal: spacing.md, paddingVertical: spacing.sm, color: colors.textNormal, fontSize: fontSize.sm },
  title: { color: colors.textSecondary, fontWeight: '600' },
  first: { color: colors.textStrong, fontWeight: '600' }
})
