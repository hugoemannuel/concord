import type { ReactNode } from 'react'
import { StyleSheet, View } from 'react-native'
import { spacing } from '../../../shared/theme/tokens'
import { useCallRoster } from '../hooks/useCallRoster'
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

/** A tela cheia de alguém da chamada: na transmissão, com quem assiste e o som dela. */
export function FullscreenLive({ userId, camera, onClose, children }: FullscreenLiveProps) {
  const name = useCallRoster().find((p) => p.id === userId)?.display_name ?? 'transmissão'
  const controls = (
    <View style={styles.controls}>
      <ScreenWatchers sharerId={userId} />
      <StreamAudio userId={userId} onMedia />
    </View>
  )
  return (
    <>
      <FullscreenMedia name={name} onClose={onClose} controls={camera ? undefined : controls}>
        {children}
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
