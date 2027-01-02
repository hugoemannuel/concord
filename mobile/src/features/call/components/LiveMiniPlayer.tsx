import { usePathname, useRouter } from 'expo-router'
import type { ReactNode } from 'react'
import { Pressable, StyleSheet, View } from 'react-native'
import { GestureDetector } from 'react-native-gesture-handler'
import Animated from 'react-native-reanimated'
import { radius } from '../../../shared/theme/tokens'
import { IconButton } from '../../../shared/ui/IconButton'
import { useMiniDrag } from '../hooks/useMiniDrag'
import { MINI } from '../lib/miniWindow'
import { useParticipantsStore } from '../store/participantsStore'
import { mainScreen, useScreenShareStore } from '../store/screenShareStore'

interface LiveMiniPlayerProps {
  onStop: (userId: string) => void
  renderScreen: (userId: string) => ReactNode
}

/** Telas que já mostram a transmissão. */
const LIVE_SCREENS = ['/chamada', '/tela-cheia']

/**
 * Saí da tela da chamada assistindo: a transmissão continua numa miniatura que dá para arrastar; tocar volta para a
 * chamada, e jogá-la para fora por um dos lados para de assistir, como o X dela.
 */
export function LiveMiniPlayer({ onStop, renderScreen }: LiveMiniPlayerProps) {
  const router = useRouter()
  const covered = LIVE_SCREENS.includes(usePathname())
  const userId = useScreenShareStore(mainScreen)
  const name = useParticipantsStore((s) => s.people.find((p) => p.id === userId)?.display_name ?? 'transmissão')
  // Fica aqui, e não na miniatura: ir à chamada e voltar não a tira do lugar.
  const { gesture, moved } = useMiniDrag(userId, onStop)
  if (covered || userId === null) return null
  return (
    <GestureDetector gesture={gesture}>
      <Animated.View collapsable={false} style={[styles.box, moved]}>
        <Pressable accessibilityRole="button" accessibilityLabel={`Voltar para a chamada: transmissão de ${name}`} onPress={() => router.push('/chamada')} style={styles.video}>
          <View pointerEvents="none" style={StyleSheet.absoluteFill}>
            {renderScreen(userId)}
          </View>
        </Pressable>
        <View style={styles.close}>
          <IconButton icon="close" label="Parar de assistir" onMedia onPress={() => onStop(userId)} />
        </View>
      </Animated.View>
    </GestureDetector>
  )
}

const styles = StyleSheet.create({
  box: { position: 'absolute', ...MINI, borderRadius: radius.lg, overflow: 'hidden', backgroundColor: '#000', elevation: 8 },
  video: { flex: 1 },
  close: { position: 'absolute', top: 0, right: 0, borderRadius: radius.md, backgroundColor: 'rgba(0,0,0,0.55)' }
})
