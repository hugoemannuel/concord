import { useState, type ReactNode } from 'react'
import { StyleSheet, View } from 'react-native'
import { spacing } from '../../../shared/theme/tokens'
import { IconButton } from '../../../shared/ui/IconButton'
import { useCallRoster } from '../hooks/useCallRoster'
import { useDrawingStore } from '../store/drawingStore'
import { DrawCanvas } from './DrawCanvas'
import { DrawToolbar } from './DrawToolbar'
import { DrawTouch } from './DrawTouch'
import { FullscreenMedia } from './FullscreenMedia'
import { ScreenWatchers } from './ScreenWatchers'
import { StreamAudio } from './StreamAudio'
import { TalkButton } from './TalkButton'

interface FullscreenLiveProps {
  userId: string
  camera: boolean
  onClose: () => void
  children: ReactNode
}

/** Quem assiste, o som da transmissão e os desenhos nela. */
function LiveControls({ userId, onDraw }: { userId: string; onDraw: () => void }) {
  const hidden = useDrawingStore((s) => s.hidden.includes(userId))
  const toggleHidden = useDrawingStore((s) => s.toggleHidden)
  return (
    <>
      <View style={styles.controls}>
        <ScreenWatchers sharerId={userId} />
        <StreamAudio userId={userId} onMedia />
      </View>
      <IconButton icon="pencil" label="Desenhar" onMedia onPress={onDraw} />
      <IconButton icon={hidden ? 'eye-off' : 'eye'} label={hidden ? 'Mostrar desenhos' : 'Ocultar desenhos (só para você)'} onMedia onPress={() => toggleHidden(userId)} />
    </>
  )
}

function useDrawing(userId: string): { drawing: boolean; start: () => void; stop: () => void } {
  const [drawing, setDrawing] = useState(false)
  return {
    drawing,
    // Começar a desenhar mostra os desenhos de novo: ninguém desenha às cegas.
    start: () => {
      if (useDrawingStore.getState().hidden.includes(userId)) useDrawingStore.getState().toggleHidden(userId)
      setDrawing(true)
    },
    stop: () => setDrawing(false)
  }
}

/** A tela cheia de alguém da chamada: na transmissão, com quem assiste, o som dela e os desenhos. */
export function FullscreenLive({ userId, camera, onClose, children }: FullscreenLiveProps) {
  const name = useCallRoster().find((p) => p.id === userId)?.display_name ?? 'transmissão'
  const { drawing, start, stop } = useDrawing(userId)
  const controls = drawing ? <DrawToolbar sharerId={userId} onClose={stop} /> : <LiveControls userId={userId} onDraw={start} />
  return (
    <>
      <FullscreenMedia name={name} onClose={onClose} controls={camera ? undefined : controls} touchLayer={drawing ? <DrawTouch sharerId={userId} /> : undefined}>
        {children}
        {camera ? null : <DrawCanvas sharerId={userId} />}
      </FullscreenMedia>
      <View pointerEvents="box-none" style={styles.talk}>
        <TalkButton compact />
      </View>
    </>
  )
}

const styles = StyleSheet.create({
  controls: { flex: 1, alignItems: 'flex-start', gap: spacing.xs },
  // Acima da barra de baixo, à direita: o polegar alcança com o celular deitado.
  talk: { position: 'absolute', right: spacing.lg, bottom: 88 }
})
