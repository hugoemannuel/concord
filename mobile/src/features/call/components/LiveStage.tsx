import type { ReactNode } from 'react'
import { ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native'
import { spacing } from '../../../shared/theme/tokens'
import { Button } from '../../../shared/ui/Button'
import type { CallUser } from '../lib/callTypes'
import { useScreenShareStore } from '../store/screenShareStore'
import { LiveCard } from './LiveCard'
import { LiveThumb } from './LiveThumb'

interface LiveStageProps {
  people: CallUser[]
  onStop: (userId: string) => void
  onFullscreen?: (userId: string) => void
  renderScreen: (userId: string) => ReactNode
}

const THUMB_WIDTH = 128

/** As transmissões que estou assistindo: uma grande com as outras embaixo, ou todas lado a lado. */
export function LiveStage({ people, onStop, onFullscreen, renderScreen }: LiveStageProps) {
  const { width } = useWindowDimensions()
  const watching = useScreenShareStore((s) => s.watching)
  const focused = useScreenShareStore((s) => s.focused)
  const focus = useScreenShareStore((s) => s.setFocused)
  if (watching.length === 0) return null

  const nameOf = (id: string): string => people.find((p) => p.id === id)?.display_name ?? 'transmissão'
  const thumb = (id: string, size: number) => <LiveThumb key={id} name={nameOf(id)} userId={id} width={size} onPress={() => focus(id)} renderScreen={renderScreen} />
  const main = watching.length === 1 ? watching[0]! : focused
  if (main === null) return <View style={styles.grid}>{watching.map((id) => thumb(id, (width - 3 * spacing.sm) / 2))}</View>
  return (
    <View>
      <LiveCard name={nameOf(main)} userId={main} onStop={() => onStop(main)} onFullscreen={onFullscreen && (() => onFullscreen(main))} renderScreen={renderScreen} />
      {watching.length > 1 ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.strip}>
          {watching.filter((id) => id !== main).map((id) => thumb(id, THUMB_WIDTH))}
          <Button title="Ver lado a lado" variant="secondary" onPress={() => focus(null)} />
        </ScrollView>
      ) : null}
    </View>
  )
}

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, padding: spacing.sm },
  strip: { alignItems: 'center', gap: spacing.sm, padding: spacing.sm }
})
