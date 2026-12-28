import type { ReactNode } from 'react'
import { StyleSheet, View, type LayoutChangeEvent } from 'react-native'
import { colors, radius } from '../../../../shared/theme/tokens'
import type { RailDropLook } from '../../lib/railDragSession'
import { RAIL_ICON } from '../../lib/railRects'

/** A barrinha na borda do trilho: comprida no que está aberto, curta no que tem novidade. */
function Pill({ selected, unread }: { selected: boolean; unread: boolean }) {
  if (!selected && !unread) return null
  return <View testID={selected ? 'rail-aberto' : 'rail-novidade'} style={[styles.pill, selected ? styles.open : styles.news]} />
}

interface RailSlotProps {
  testID?: string
  selected?: boolean
  unread?: boolean
  /** Durante o arrasto: apagado se é ele que sai; a linha ou o contorno de onde vai cair. */
  look?: RailDropLook
  onLayout?: (event: LayoutChangeEvent) => void
  children: ReactNode
}

/** O lugar de um ícone no trilho, com a barrinha da borda e o aviso de onde o arrastado vai cair. */
export function RailSlot({ testID, selected = false, unread = false, look = null, onLayout, children }: RailSlotProps) {
  return (
    <View testID={testID} onLayout={onLayout} style={look === 'source' ? styles.source : null}>
      <Pill selected={selected} unread={unread} />
      {children}
      {look === 'before' || look === 'after' ? <View testID={`rail-soltar-${look}`} style={[styles.line, look === 'before' ? styles.before : styles.after]} /> : null}
      {look === 'inside' ? <View testID="rail-soltar-inside" pointerEvents="none" style={styles.inside} /> : null}
    </View>
  )
}

const styles = StyleSheet.create({
  source: { opacity: 0.3 },
  pill: { position: 'absolute', left: -(72 - RAIL_ICON) / 2, width: 4, borderTopRightRadius: 4, borderBottomRightRadius: 4, backgroundColor: colors.textStrong },
  open: { top: 4, height: RAIL_ICON - 8 },
  news: { top: RAIL_ICON / 2 - 4, height: 8 },
  line: { position: 'absolute', left: 0, right: 0, height: 4, borderRadius: radius.pill, backgroundColor: colors.brand },
  before: { top: -6 },
  after: { bottom: -6 },
  inside: { ...StyleSheet.absoluteFill, borderWidth: 3, borderColor: colors.brand, borderRadius: radius.lg }
})
