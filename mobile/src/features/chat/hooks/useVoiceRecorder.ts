import { RecordingPresets, requestRecordingPermissionsAsync, setAudioModeAsync, useAudioRecorder } from 'expo-audio'
import { useCallback, useEffect, useRef, useState } from 'react'
import { showToast } from '../../../shared/store/toastStore'
import type { PickedFile } from '../lib/attachments'
import { recordElapsed, recordStep, type RecordAction, type RecordEvent, type RecordState } from '../lib/voiceRecord'

const TICK_MS = 200
const IDLE: RecordState = { phase: 'idle' }

/** Texto do desktop quando o microfone não abre (sem permissão ou ocupado). */
export const MIC_FAILED = 'Não foi possível acessar o microfone.'

/** O arquivo gravado, pronto para subir como anexo de áudio (m4a, que o servidor aceita como audio/mp4). */
const recordedFile = (uri: string, durationMs: number): PickedFile => ({ uri, name: 'gravacao.m4a', mimeType: 'audio/mp4', size: 0, duration_ms: durationMs })

/**
 * Gravação do áudio do chat com as regras do desktop (lib/voiceRecord): segurar grava, soltar envia, soltar fora
 * cancela, toque rápido descarta e 5 min envia sozinho.
 */
export function useVoiceRecorder(onRecorded: (file: PickedFile) => void) {
  const recorder = useAudioRecorder(RecordingPresets.HIGH_QUALITY)
  const [state, setState] = useState<RecordState>(IDLE)
  const stateRef = useRef<RecordState>(IDLE)
  const [now, setNow] = useState(() => Date.now())
  // O microfone pode demorar a abrir (primeira permissão): o fim espera o começo.
  const starting = useRef<Promise<boolean> | null>(null)

  const begin = useCallback(async (): Promise<boolean> => {
    try {
      const permission = await requestRecordingPermissionsAsync()
      if (!permission.granted) throw new Error('sem permissão')
      await setAudioModeAsync({ allowsRecording: true, playsInSilentMode: true })
      await recorder.prepareToRecordAsync()
      recorder.record()
      return true
    } catch {
      stateRef.current = IDLE
      setState(IDLE)
      showToast(MIC_FAILED, 'error')
      return false
    }
  }, [recorder])

  const finish = useCallback(
    async (send: boolean, durationMs: number): Promise<void> => {
      const opened = await starting.current
      starting.current = null
      if (!opened) return
      await recorder.stop()
      await setAudioModeAsync({ allowsRecording: false }).catch(() => {})
      if (send && recorder.uri) onRecorded(recordedFile(recorder.uri, durationMs))
    },
    [recorder, onRecorded]
  )

  const run = useCallback(
    (action: RecordAction, durationMs: number): void => {
      if (action === 'start') starting.current = begin()
      else if (action) void finish(action === 'send', durationMs)
    },
    [begin, finish]
  )

  const dispatch = useCallback(
    (event: RecordEvent): void => {
      const before = stateRef.current
      const { state: next, action } = recordStep(before, event)
      stateRef.current = next
      setState(next)
      const at = 'at' in event ? event.at : Date.now()
      run(action, before.phase === 'recording' ? at - before.startedAt : 0)
    },
    [run]
  )

  useEffect(() => {
    if (state.phase !== 'recording') return
    const timer = setInterval(() => {
      const at = Date.now()
      setNow(at)
      dispatch({ type: 'tick', at })
    }, TICK_MS)
    return () => clearInterval(timer)
  }, [state.phase, dispatch])

  return {
    recording: state.phase === 'recording',
    /** Dedo ainda em cima do botão (soltar envia); fora, soltar cancela. */
    inside: state.phase === 'recording' && state.inside,
    elapsed: recordElapsed(state, now),
    press: () => dispatch({ type: 'press', at: Date.now() }),
    release: () => dispatch({ type: 'release', at: Date.now() }),
    leave: () => dispatch({ type: 'leave' }),
    enter: () => dispatch({ type: 'enter' })
  }
}
