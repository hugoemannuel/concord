import { Stack, useLocalSearchParams } from 'expo-router'
import { StatusBar } from 'expo-status-bar'
import { FullscreenLive } from '../../src/features/call/components/FullscreenLive'
import { useCloseWhen } from '../../src/features/call/hooks/useCloseWhen'
import { useLiveOver } from '../../src/features/call/hooks/useLiveOver'
import { LiveCamera } from '../../src/features/call/lib/livekitCamera'
import { LiveScreen } from '../../src/features/call/lib/livekitScreen'
import { useGoBack } from '../../src/shared/hooks/useGoBack'

/** Transmissão (`tipo=tela`) ou câmera em tela cheia. É a única tela do app que gira com o aparelho. */
export default function FullscreenRoute() {
  const goBack = useGoBack()
  const { tipo, id } = useLocalSearchParams<{ tipo: string; id: string }>()
  const camera = tipo === 'camera'
  useCloseWhen(useLiveOver(camera, id))
  return (
    <>
      <Stack.Screen options={{ orientation: 'all', navigationBarHidden: true, animation: 'fade' }} />
      <StatusBar hidden />
      <FullscreenLive userId={id} camera={camera} onClose={goBack}>
        {camera ? <LiveCamera userId={id} fit="contain" /> : <LiveScreen userId={id} />}
      </FullscreenLive>
    </>
  )
}
