import { useEffect } from 'react'
import { AccessibilityInfo, ActivityIndicator, ScrollView, StyleSheet, Text, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { colors, fontSize, spacing } from '../../../../shared/theme/tokens'
import { IconButton } from '../../../../shared/ui/IconButton'
import { LoadFailed } from '../../../../shared/ui/LoadFailed'
import { useChannelMoves, type ChannelMoves } from '../../hooks/useChannelMoves'
import { useCollapsedCategories } from '../../hooks/useCollapsedCategories'
import { ROW_HEIGHT, useRowDrag } from '../../hooks/useRowDrag'
import { useServerSettingsAccess } from '../../hooks/useServerSettingsAccess'
import { Perm } from '../../lib/permissions'
import { dropOf, previewRows, type ReorderRow } from '../../lib/reorderRows'
import { useServersStore } from '../../store/serversStore'
import { DraggableRow } from './DraggableRow'

const announce = (row: Pick<ReorderRow, 'kind'>): void => AccessibilityInfo.announceForAccessibility(row.kind === 'category' ? 'Categoria movida.' : 'Canal movido.')

function RowList({ serverId, moves }: { serverId: string; moves: ChannelMoves }) {
  const { rows } = moves
  const { drag, fingerTop, scroll, frame, onScroll, start, move, finish } = useRowDrag(rows)
  const { expand } = useCollapsedCategories(serverId)
  const { bottom } = useSafeAreaInsets()
  const slots = new Map(previewRows(rows, drag).map((row, index) => [row.id, index + (drag?.base ?? 0)]))

  const end = (): void => {
    const landed = finish()
    const drop = landed && dropOf(rows, landed)
    if (!drop) return
    moves.drop(drop)
    // Foi parar numa categoria recolhida: abre, para a lista mostrar onde ele ficou.
    if (drop.kind === 'channel' && drop.category) expand(drop.category)
    announce(drop)
  }
  const step = (row: ReorderRow, direction: 'up' | 'down'): void => {
    if (row.kind === 'category') moves.moveCategory(row.id, direction)
    else moves.moveChannel(row.id, direction)
    announce(row)
  }
  return (
    <View ref={frame} collapsable={false} style={styles.fill}>
      <ScrollView ref={scroll} onScroll={onScroll} scrollEventThrottle={16} contentContainerStyle={[styles.list, { height: rows.length * ROW_HEIGHT + bottom + spacing.xl }]}>
        {rows.map((row) => (
          <DraggableRow key={row.id} row={row} slot={slots.get(row.id) ?? null} dragging={drag?.id === row.id} fingerTop={fingerTop} onStart={() => start(row.id)} onMove={move} onEnd={end} onStep={(direction) => step(row, direction)} />
        ))}
      </ScrollView>
    </View>
  )
}

function Content({ serverId }: { serverId: string }) {
  const access = useServerSettingsAccess(serverId)
  const moves = useChannelMoves(serverId)
  const failed = useServersStore((s) => s.channelsError[serverId] === true)
  const load = (): void => void useServersStore.getState().loadChannels(serverId)
  const missing = moves === null
  useEffect(() => {
    if (missing) void useServersStore.getState().loadChannels(serverId)
  }, [missing, serverId])
  if (!moves) return failed ? <LoadFailed text="Não foi possível carregar os canais." onRetry={load} /> : <ActivityIndicator color={colors.brand} style={styles.loading} />
  if (!access.can(Perm.MANAGE_CHANNELS)) return <Text style={styles.note}>Você não tem acesso a esta seção.</Text>
  return (
    <>
      <Text style={styles.note}>Arraste pela alça para mudar a ordem ou levar um canal para outra categoria.</Text>
      <RowList serverId={serverId} moves={moves} />
    </>
  )
}

/** Organizar canais: arrastar canais e categorias (no desktop, direto na barra lateral). Grava a cada vez que solta. */
export function OrganizeChannelsScreen({ serverId, onBack }: { serverId: string; onBack: () => void }) {
  return (
    <View style={styles.screen}>
      <View style={styles.header}>
        <IconButton icon="arrow-back" label="Voltar" onPress={onBack} />
        <Text accessibilityRole="header" style={styles.title}>
          Organizar canais
        </Text>
      </View>
      <Content serverId={serverId} />
    </View>
  )
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bgPrimary },
  fill: { flex: 1 },
  header: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingHorizontal: spacing.sm },
  title: { flex: 1, color: colors.textStrong, fontSize: fontSize.lg, fontWeight: '700' },
  note: { color: colors.textMuted, fontSize: fontSize.sm, paddingHorizontal: spacing.lg, paddingBottom: spacing.md },
  list: { marginHorizontal: spacing.md },
  loading: { padding: spacing.xl }
})
