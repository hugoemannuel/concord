import { act, renderHook } from '@testing-library/react-native'
import * as ExpoAudio from 'expo-audio'
import { useToastStore } from '../../../shared/store/toastStore'
import { RECORD_MIN_MS } from '../lib/voiceRecord'
import { MIC_FAILED, useVoiceRecorder } from './useVoiceRecorder'

const recorder = (ExpoAudio as unknown as { __recorder: { record: jest.Mock; stop: jest.Mock } }).__recorder

beforeEach(() => {
  jest.useFakeTimers()
  jest.clearAllMocks()
  useToastStore.setState({ current: null })
})
afterEach(() => jest.useRealTimers())

async function setup() {
  const onRecorded = jest.fn()
  const hook = await renderHook(() => useVoiceRecorder(onRecorded))
  return { hook, onRecorded }
}

describe('useVoiceRecorder', () => {
  it('segurar grava; soltar em cima envia o m4a com a duração', async () => {
    const { hook, onRecorded } = await setup()
    await act(async () => hook.result.current.press())
    expect(hook.result.current.recording).toBe(true)
    expect(recorder.record).toHaveBeenCalled()
    await act(async () => jest.advanceTimersByTime(2000))
    expect(hook.result.current.elapsed).toBeGreaterThanOrEqual(1800)
    await act(async () => hook.result.current.release())
    expect(recorder.stop).toHaveBeenCalled()
    expect(onRecorded).toHaveBeenCalledWith(expect.objectContaining({ uri: 'file:///gravacao.m4a', name: 'gravacao.m4a', mimeType: 'audio/mp4' }), false)
    expect(onRecorded.mock.calls[0][0].duration_ms).toBeGreaterThanOrEqual(1800)
  })

  it('arrastar para fora e soltar cancela; toque rápido descarta', async () => {
    const { hook, onRecorded } = await setup()
    await act(async () => hook.result.current.press())
    await act(async () => jest.advanceTimersByTime(1000))
    await act(async () => hook.result.current.leave())
    expect(hook.result.current.inside).toBe(false)
    await act(async () => hook.result.current.release())
    await act(async () => hook.result.current.press())
    await act(async () => jest.advanceTimersByTime(RECORD_MIN_MS / 2))
    await act(async () => hook.result.current.release())
    expect(onRecorded).not.toHaveBeenCalled()
    expect(recorder.stop).toHaveBeenCalledTimes(2)
    expect(useToastStore.getState().current?.text).toBe('Segure o botão para gravar.')
  })

  it('soltou antes de o microfone abrir (a permissão estava na tela): não envia, avisa', async () => {
    let allow: (p: unknown) => void = () => {}
    jest.mocked(ExpoAudio.requestRecordingPermissionsAsync).mockReturnValueOnce(new Promise((r) => (allow = r)) as never)
    const { hook, onRecorded } = await setup()
    await act(async () => hook.result.current.press())
    await act(async () => jest.advanceTimersByTime(4000))
    await act(async () => hook.result.current.release())
    await act(async () => allow({ granted: true }))
    expect(onRecorded).not.toHaveBeenCalled()
    expect(recorder.stop).toHaveBeenCalled()
    expect(useToastStore.getState().current?.text).toBe('Não foi possível gravar. Segure de novo.')
  })

  it('sem permissão do microfone: avisa e não grava', async () => {
    jest.mocked(ExpoAudio.requestRecordingPermissionsAsync).mockResolvedValueOnce({ granted: false } as never)
    const { hook, onRecorded } = await setup()
    await act(async () => hook.result.current.press())
    expect(useToastStore.getState().current?.text).toBe(MIC_FAILED)
    expect(hook.result.current.recording).toBe(false)
    expect(onRecorded).not.toHaveBeenCalled()
  })
})
