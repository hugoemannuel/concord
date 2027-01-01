import { useState, type ReactNode } from 'react'
import { FlatList, StyleSheet, View, useWindowDimensions, type LayoutChangeEvent } from 'react-native'
import { spacing } from '../../../shared/theme/tokens'
import { useAuthStore } from '../../auth/store/authStore'
import { useLoadCallRoles } from '../hooks/useCallNameInk'
import { callGrid } from '../lib/callGrid'
import type { CallUser } from '../lib/callTypes'
import { CallSwipeZone } from './CallSwipe'
import { CallTile } from './CallTile'

interface CallPeopleGridProps {
  people: CallUser[]
  onWatch?: (userId: string) => void
  onOpenAudio: (user: CallUser) => void
  /** Abre a câmera de alguém em tela cheia. */
  onFullscreen?: (userId: string) => void
  renderCamera?: (userId: string) => ReactNode
}

/** A grade de quem está na chamada, dividindo o espaço que sobrou na tela. */
export function CallPeopleGrid({ people, onWatch, onOpenAudio, onFullscreen, renderCamera }: CallPeopleGridProps) {
  const { width, height: windowHeight } = useWindowDimensions()
  const [gridHeight, setGridHeight] = useState(windowHeight * 0.55)
  const meId = useAuthStore((s) => s.user?.id)
  useLoadCallRoles()
  const grid = callGrid(width, gridHeight, people.length)
  const onLayout = ({ nativeEvent }: LayoutChangeEvent): void => setGridHeight(nativeEvent.layout.height)
  return (
    <View style={styles.body} onLayout={onLayout}>
      <CallSwipeZone name="pessoas" rolls={grid.scroll} style={styles.body}>
        <FlatList
          key={grid.columns}
          data={people}
          numColumns={grid.columns}
          scrollEnabled={grid.scroll}
          keyExtractor={(p) => p.id}
          columnWrapperStyle={grid.columns > 1 ? styles.row : undefined}
          contentContainerStyle={styles.grid}
          renderItem={({ item }) => (
            <CallTile user={item} isMe={item.id === meId} height={grid.tileHeight} avatarSize={grid.avatar} onWatch={onWatch} onOpenAudio={onOpenAudio} onFullscreen={onFullscreen} renderCamera={renderCamera} />
          )}
        />
      </CallSwipeZone>
    </View>
  )
}

const styles = StyleSheet.create({
  body: { flex: 1 },
  grid: { padding: spacing.md, gap: spacing.md, flexGrow: 1 },
  row: { gap: spacing.md }
})
