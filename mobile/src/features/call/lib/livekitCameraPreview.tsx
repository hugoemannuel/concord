import { VideoView } from '@livekit/react-native'
import { createLocalVideoTrack, type LocalVideoTrack } from 'livekit-client'
import { useEffect, useRef, useState } from 'react'
import { StyleSheet } from 'react-native'
import type { CameraFacing } from '../store/cameraPrefsStore'
import { releaseNativeTrack } from './releaseNativeTrack'

function close(track: LocalVideoTrack): void {
  track.stop()
  releaseNativeTrack(track.mediaStreamTrack)
}

interface CameraPreviewProps {
  facing: CameraFacing
  onReady: () => void
  onError: () => void
}

/**
 * A minha câmera só para mim, sem publicar nada. Abre ao montar (ou ao trocar de câmera) e fecha ao sair. Fica com o
 * SDK, fora da cobertura do Jest como o livekitCamera.tsx (ADR 0023).
 */
export function CameraPreview({ facing, onReady, onError }: CameraPreviewProps) {
  const [track, setTrack] = useState<LocalVideoTrack>()
  const report = useRef({ onReady, onError })
  useEffect(() => {
    report.current = { onReady, onError }
  })
  useEffect(() => {
    let alive = true
    let opened: LocalVideoTrack | undefined
    createLocalVideoTrack({ facingMode: facing })
      .then((next) => {
        if (!alive) return close(next)
        opened = next
        setTrack(next)
        report.current.onReady()
      })
      .catch(() => alive && report.current.onError())
    return () => {
      alive = false
      setTrack(undefined)
      if (opened) close(opened)
    }
  }, [facing])
  return <VideoView videoTrack={track} objectFit="cover" mirror={facing === 'user'} style={StyleSheet.absoluteFill} />
}
