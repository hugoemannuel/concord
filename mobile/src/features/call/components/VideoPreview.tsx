import { useEffect, useState } from 'react'
import { StyleSheet, Text, View } from 'react-native'
import { darkColors, fontSize, radius, spacing } from '../../../shared/theme/tokens'
import { ensureCameraPermission } from '../lib/cameraPermission'
import { CameraPreview } from '../lib/livekitCameraPreview'
import { useCameraPrefsStore } from '../store/cameraPrefsStore'

type Status = 'asking' | 'opening' | 'live' | 'denied' | 'failed'

const TEXTS: Record<Status, string | null> = {
  asking: 'Abrindo a câmera…',
  opening: 'Abrindo a câmera…',
  live: null,
  denied: 'Permita o acesso à câmera para ver a prévia.',
  failed: 'Não foi possível acessar a câmera.'
}

/** Quadro 16:9 com a minha câmera, como os outros vão ver, ou o motivo de não haver. */
export function VideoPreview() {
  const [status, setStatus] = useState<Status>('asking')
  const facing = useCameraPrefsStore((s) => s.facing)
  useEffect(() => {
    let alive = true
    ensureCameraPermission()
      .catch(() => false)
      .then((granted) => {
        if (alive) setStatus(granted ? 'opening' : 'denied')
      })
    return () => {
      alive = false
    }
  }, [])
  const text = TEXTS[status]
  return (
    <View accessible accessibilityLabel="Prévia da câmera" style={styles.frame}>
      {status === 'opening' || status === 'live' ? <CameraPreview facing={facing} onReady={() => setStatus('live')} onError={() => setStatus('failed')} /> : null}
      {text ? <Text style={styles.text}>{text}</Text> : null}
    </View>
  )
}

const styles = StyleSheet.create({
  frame: { width: '100%', maxWidth: 480, alignSelf: 'center', aspectRatio: 16 / 9, alignItems: 'center', justifyContent: 'center', padding: spacing.md, borderRadius: radius.lg, overflow: 'hidden', backgroundColor: '#000' },
  text: { color: darkColors.textMuted, fontSize: fontSize.sm, textAlign: 'center' }
})
