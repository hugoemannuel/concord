import { usePathname, useRouter } from 'expo-router'
import { useRef, type ReactNode } from 'react'
import { Animated, PanResponder, Pressable, StyleSheet, View } from 'react-native'
import { radius, spacing } from '../../../shared/theme/tokens'
import { IconButton } from '../../../shared/ui/IconButton'
import { useParticipantsStore } from '../store/participantsStore'
import { mainScreen, useScreenShareStore } from '../store/screenShareStore'

interface LiveMiniPlayerProps {
  onStop: (userId: string) => void
  renderScreen: (userId: string) => ReactNode
}

/** Telas que já mostram a transmissão. */
const LIVE_SCREENS = ['/chamada', '/tela-cheia']
/** Menos que isso é toque, não arraste. */
const DRAG_MIN = 6

/** Saí da tela da chamada assistindo: a transmissão continua numa miniatura que dá para arrastar; tocar volta para a chamada. */
export function LiveMiniPlayer({ onStop, renderScreen }: LiveMiniPlayerProps) {
  const router = useRouter()
  const covered = LIVE_SCREENS.includes(usePathname())
  const userId = useScreenShareStore(mainScreen)
  const name = useParticipantsStore((s) => s.people.find((p) => p.id === userId)?.display_name ?? 'transmissão')
  const at = useRef(new Animated.ValueXY()).current
  const pan = useRef(
    PanResponder.create({
      onMoveShouldSetPanResponder: (_, { dx, dy }) => Math.hypot(dx, dy) > DRAG_MIN,
      onPanResponderGrant: () => at.extractOffset(),
      onPanResponderMove: Animated.event([null, { dx: at.x, dy: at.y }], { useNativeDriver: false }),
      onPanResponderRelease: () => at.flattenOffset()
    })
  ).current
  if (covered || userId === null) return null
  return (
    <Animated.View {...pan.panHandlers} style={[styles.box, { transform: at.getTranslateTransform() }]}>
      <Pressable accessibilityRole="button" accessibilityLabel={`Voltar para a chamada: transmissão de ${name}`} onPress={() => router.push('/chamada')} style={styles.video}>
        <View pointerEvents="none" style={StyleSheet.absoluteFill}>
          {renderScreen(userId)}
        </View>
      </Pressable>
      <View style={styles.close}>
        <IconButton icon="close" label="Parar de assistir" onMedia onPress={() => onStop(userId)} />
      </View>
    </Animated.View>
  )
}

const WIDTH = 176

const styles = StyleSheet.create({
  box: { position: 'absolute', right: spacing.md, bottom: 140, width: WIDTH, height: (WIDTH * 9) / 16, borderRadius: radius.lg, overflow: 'hidden', backgroundColor: '#000', elevation: 8 },
  video: { flex: 1 },
  close: { position: 'absolute', top: 0, right: 0, borderRadius: radius.md, backgroundColor: 'rgba(0,0,0,0.55)' }
})
