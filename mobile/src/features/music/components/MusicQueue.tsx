import { useState } from 'react'
import { Pressable, StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, MIN_TOUCH, radius, spacing, veil } from '../../../shared/theme/tokens'
import { IconButton } from '../../../shared/ui/IconButton'
import { removeQueueItem, swapQueueItems, type MusicItem } from '../api/music'
import { formatDuration, QUEUE_PREVIEW, T17, T20 } from '../lib/music'
import { musicFailed } from '../lib/musicFailed'
import { swapTarget } from '../lib/musicQueue'

interface MusicQueueProps {
  queue: MusicItem[]
  serverId: string
  meId?: string
}

/** Trocar uma música minha de lugar com a minha de cima ou de baixo (no desktop, arrastando). */
function MoveButtons({ index, queue, serverId, meId }: MusicQueueProps & { index: number }) {
  const item = queue[index]!
  const button = (direction: -1 | 1) => {
    const other = swapTarget(queue, index, direction, meId)
    if (!other) return null
    const up = direction === -1
    return <IconButton icon={up ? 'arrow-up' : 'arrow-down'} label={`Mover ${item.title} para ${up ? 'cima' : 'baixo'}`} onPress={() => void swapQueueItems(serverId, item.id, other.id).catch(musicFailed)} />
  }
  return (
    <>
      {button(-1)}
      {button(1)}
    </>
  )
}

function QueueRow({ index, queue, serverId, meId }: MusicQueueProps & { index: number }) {
  const item = queue[index]!
  const mine = item.requested_by.id === meId
  return (
    <View style={[styles.row, mine && styles.rowMine]}>
      <Text style={styles.index}>{index + 1}</Text>
      <View style={styles.rowText}>
        <Text style={styles.rowTitle} numberOfLines={1}>
          {item.title}
        </Text>
        <Text style={styles.rowMeta} numberOfLines={1}>
          {formatDuration(item.duration_ms)} · @{item.requested_by.username}
        </Text>
      </View>
      {mine ? (
        <>
          <MoveButtons index={index} queue={queue} serverId={serverId} meId={meId} />
          <IconButton icon="close" label={`Remover ${item.title}`} onPress={() => void removeQueueItem(serverId, item.id).catch(musicFailed)} />
        </>
      ) : null}
    </View>
  )
}

/** "Próximas": a fila, com as minhas músicas podendo trocar de lugar ou sair. */
export function MusicQueue({ queue, serverId, meId }: MusicQueueProps) {
  const [showAll, setShowAll] = useState(false)
  if (queue.length === 0) return <Text style={styles.empty}>{T17.empty}</Text>
  const shown = showAll ? queue : queue.slice(0, QUEUE_PREVIEW)
  return (
    <View style={styles.queue}>
      {shown.map((item, index) => (
        <QueueRow key={item.id} index={index} queue={queue} serverId={serverId} meId={meId} />
      ))}
      {queue.length > QUEUE_PREVIEW ? (
        <Pressable accessibilityRole="button" accessibilityState={{ expanded: showAll }} onPress={() => setShowAll((v) => !v)} style={styles.button}>
          <Text style={styles.buttonText}>{showAll ? T20.seeLess : T20.seeMore(queue.length - QUEUE_PREVIEW)}</Text>
        </Pressable>
      ) : null}
    </View>
  )
}

const styles = StyleSheet.create({
  empty: { color: colors.textFaint, fontSize: fontSize.sm },
  queue: { gap: spacing.xs },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingLeft: spacing.sm, borderRadius: 4, minHeight: MIN_TOUCH },
  rowMine: { backgroundColor: veil(0.05) },
  index: { width: 16, color: colors.textFaint, fontSize: fontSize.xs },
  rowText: { flex: 1 },
  rowTitle: { color: colors.textStrong, fontSize: fontSize.sm },
  rowMeta: { color: colors.textFaint, fontSize: 11 },
  button: { minHeight: MIN_TOUCH, alignItems: 'center', justifyContent: 'center', borderRadius: radius.md, backgroundColor: veil(0.1), paddingHorizontal: spacing.md },
  buttonText: { color: colors.textStrong, fontSize: fontSize.sm, fontWeight: '600' }
})
