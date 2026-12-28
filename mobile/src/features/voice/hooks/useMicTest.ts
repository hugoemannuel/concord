import { RecordingPresets, requestRecordingPermissionsAsync, setAudioModeAsync, useAudioRecorder, useAudioRecorderState } from 'expo-audio'
import { useCallback, useEffect, useRef, useState } from 'react'
import { showToast } from '../../../shared/store/toastStore'
import { clipPlayer } from '../../soundboard/lib/soundboardPlayer'
import { micLevel } from '../lib/micLevel'

/** Ninguém testa por mais que isso: para sozinho e toca de volta. */
export const MIC_TEST_MAX_MS = 10_000
const LEVEL_MS = 100
const OPTIONS = { ...RecordingPresets.HIGH_QUALITY, isMeteringEnabled: true }

export type MicTestPhase = 'idle' | 'recording' | 'playing'

/**
 * "Teste do microfone": grava um pouco (com o nível na tela) e toca de volta. O desktop toca ao vivo; no celular o
 * alto-falante fica ao lado do microfone e daria microfonia.
 */
export function useMicTest(): { phase: MicTestPhase; level: number; start: () => Promise<void>; stop: () => Promise<void> } {
  const recorder = useAudioRecorder(OPTIONS)
  const { metering } = useAudioRecorderState(recorder, LEVEL_MS)
  const [phase, setPhase] = useState<MicTestPhase>('idle')
  const recording = useRef(false)

  /** Para de gravar e devolve o arquivo, se havia gravação. */
  const finish = useCallback(async (): Promise<string | null> => {
    if (!recording.current) return null
    recording.current = false
    await recorder.stop()
    await setAudioModeAsync({ allowsRecording: false }).catch(() => {})
    return recorder.uri
  }, [recorder])

  const start = useCallback(async (): Promise<void> => {
    try {
      const permission = await requestRecordingPermissionsAsync()
      if (!permission.granted) throw new Error('sem permissão')
      await setAudioModeAsync({ allowsRecording: true, playsInSilentMode: true })
      await recorder.prepareToRecordAsync()
      recorder.record()
      recording.current = true
      setPhase('recording')
    } catch {
      showToast('Não foi possível abrir o microfone.', 'error')
    }
  }, [recorder])

  const stop = useCallback(async (): Promise<void> => {
    if (phase === 'playing') return clipPlayer.stopAll()
    const uri = await finish().catch(() => null)
    if (!uri) return setPhase('idle')
    setPhase('playing')
    clipPlayer.play(uri, 1, () => setPhase('idle'), MIC_TEST_MAX_MS + 2000)
  }, [phase, finish])

  useEffect(() => {
    if (phase !== 'recording') return
    const timer = setTimeout(() => void stop(), MIC_TEST_MAX_MS)
    return () => clearTimeout(timer)
  }, [phase, stop])

  // Saiu da tela: o microfone fecha e a gravação não toca.
  useEffect(
    () => () => {
      clipPlayer.stopAll()
      void finish().catch(() => undefined)
    },
    [finish]
  )

  return { phase, level: phase === 'recording' ? micLevel(metering) : 0, start, stop }
}
