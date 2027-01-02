import { requestRecordingPermissionsAsync, setAudioModeAsync, type AudioRecorder } from 'expo-audio'
import { useCallback, useEffect, useRef, useState } from 'react'
import { showToast } from '../../../shared/store/toastStore'
import type { PickedFile } from '../lib/attachments'
import { openRecorder } from '../lib/openRecorder'
import { recordElapsed, recordStep, type RecordAction, type RecordEvent, type RecordState } from '../lib/voiceRecord'

const TICK_MS = 200
const IDLE: RecordState = { phase: 'idle' }

/** Texto do desktop quando o microfone não abre (sem permissão ou ocupado). */
export const MIC_FAILED = 'Não foi possível acessar o microfone.'
/** Soltou antes de o microfone abrir (a primeira permissão), ou a gravação se perdeu. */
const RECORD_FAILED = 'Não foi possível gravar. Segure de novo.'
/** Toque rápido no microfone. */
const HOLD_TO_RECORD = 'Segure o botão para gravar.'

/** O arquivo gravado, pronto para subir como anexo de áudio (m4a, que o servidor aceita como audio/mp4). */
const recordedFile = (uri: string, durationMs: number): PickedFile => ({ uri, name: 'gravacao.m4a', mimeType: 'audio/mp4', size: 0, duration_ms: durationMs })

/**
 * Gravação do áudio do chat com as regras do desktop (lib/voiceRecord): segurar grava, soltar envia, soltar fora
 * cancela, toque rápido descarta e 5 min envia sozinho. `listenFirst`: a pessoa quer ouvir antes de enviar.
 */
export function useVoiceRecorder(onRecorded: (file: PickedFile, listenFirst: boolean) => void) {
  /** O gravador aberto agora: nasce ao segurar o botão e é solto no fim ou ao sair da conversa. */
  const open = useRef<AudioRecorder | null>(null)
  const closed = useRef(false)
  const [state, setState] = useState<RecordState>(IDLE)
  const stateRef = useRef<RecordState>(IDLE)
  const [now, setNow] = useState(() => Date.now())
  // O microfone pode demorar a abrir (primeira permissão): o fim espera o começo.
  const starting = useRef<Promise<AudioRecorder | null> | null>(null)
  /** Quando a gravação começou de verdade (null = o microfone ainda não abriu). */
  const openedAt = useRef<number | null>(null)
  const listenFirst = useRef(false)

  const drop = useCallback((): void => {
    open.current?.release()
    open.current = null
  }, [])

  const begin = useCallback(async (): Promise<AudioRecorder | null> => {
    try {
      const permission = await requestRecordingPermissionsAsync()
      if (!permission.granted) throw new Error('sem permissão')
      // Saiu da conversa com o pedido na tela, ou logo depois: ninguém mais desligaria o modo de gravação.
      if (closed.current) return null
      await setAudioModeAsync({ allowsRecording: true, playsInSilentMode: true })
      if (closed.current) return null
      const recorder = openRecorder()
      open.current = recorder
      await recorder.prepareToRecordAsync()
      if (open.current !== recorder) return null
      recorder.record()
      openedAt.current = Date.now()
      return recorder
    } catch {
      drop()
      stateRef.current = IDLE
      setState(IDLE)
      if (!closed.current) showToast(MIC_FAILED, 'error')
      return null
    }
  }, [drop])

  const finish = useCallback(
    async (send: boolean, endedAt: number): Promise<void> => {
      const began = openedAt.current
      const review = listenFirst.current
      const recorder = await starting.current
      starting.current = null
      openedAt.current = null
      if (!recorder) return
      // Daqui em diante quem solta é este fim, mesmo que a pessoa saia da conversa no meio.
      if (open.current === recorder) open.current = null
      const uri = await recorder.stop().then(
        () => recorder.uri,
        () => null
      )
      recorder.release()
      await setAudioModeAsync({ allowsRecording: false }).catch(() => {})
      if (!send) return
      if (began !== null && uri) onRecorded(recordedFile(uri, Math.max(1, endedAt - began)), review)
      else showToast(RECORD_FAILED, 'error')
    },
    [onRecorded]
  )

  const run = useCallback(
    (action: RecordAction, at: number): void => {
      if (action === 'start') starting.current = begin()
      else if (action) void finish(action === 'send', at)
      if (action === 'discard') showToast(HOLD_TO_RECORD)
    },
    [begin, finish]
  )

  const dispatch = useCallback(
    (event: RecordEvent): void => {
      const { state: next, action } = recordStep(stateRef.current, event)
      stateRef.current = next
      setState(next)
      run(action, 'at' in event ? event.at : Date.now())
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

  // Saiu da tela no meio da gravação: descarta, e o som do aparelho volta ao normal.
  useEffect(() => {
    closed.current = false
    return () => {
      closed.current = true
      drop()
      if (stateRef.current.phase === 'recording') void setAudioModeAsync({ allowsRecording: false }).catch(() => {})
    }
  }, [drop])

  return {
    recording: state.phase === 'recording',
    /** Dedo ainda em cima do botão (soltar envia); fora, soltar cancela. */
    inside: state.phase === 'recording' && state.inside,
    elapsed: recordElapsed(state, now),
    press: () => {
      listenFirst.current = false
      dispatch({ type: 'press', at: Date.now() })
    },
    release: () => dispatch({ type: 'release', at: Date.now() }),
    leave: () => dispatch({ type: 'leave' }),
    /** De volta ao botão; ou em cima dele, para ouvir antes de enviar. */
    enter: (listen = false) => {
      listenFirst.current = listen
      dispatch({ type: 'enter' })
    }
  }
}
