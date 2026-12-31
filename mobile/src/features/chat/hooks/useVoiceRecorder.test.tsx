import { act, renderHook } from '@testing-library/react-native'
import * as ExpoAudio from 'expo-audio'
import { useToastStore } from '../../../shared/store/toastStore'
import { RECORD_MIN_MS } from '../lib/voiceRecord'
import { MIC_FAILED, useVoiceRecorder } from './useVoiceRecorder'

const recorder = (ExpoAudio as unknown as { __recorder: { record: jest.Mock; stop: jest.Mock; release: jest.Mock } }).__recorder
const openRecorder = jest.mocked(ExpoAudio.AudioModule.AudioRecorder)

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
  // Regressão: o app acordado por um aviso monta a conversa sem Activity, e abrir o gravador ali lança ("The current
  // activity is no longer available"): a tela inteira virava "Algo deu errado".
  it('abrir a conversa não abre o gravador: ele só nasce ao segurar o botão e é solto no fim', async () => {
    const { hook } = await setup()
    expect(openRecorder).not.toHaveBeenCalled()
    await act(async () => hook.result.current.press())
    expect(openRecorder).toHaveBeenCalledTimes(1)
    await act(async () => jest.advanceTimersByTime(2000))
    await act(async () => hook.result.current.release())
    expect(recorder.release).toHaveBeenCalledTimes(1)
  })

  it('gravador que o Android não deixa abrir: avisa, sem derrubar a tela', async () => {
    openRecorder.mockImplementationOnce(() => {
      throw new Error('The current activity is no longer available')
    })
    const { hook } = await setup()
    await act(async () => hook.result.current.press())
    expect(useToastStore.getState().current?.text).toBe(MIC_FAILED)
    expect(hook.result.current.recording).toBe(false)
  })

  it('sair da conversa gravando solta o gravador, mesmo com o microfone ainda abrindo', async () => {
    const { hook } = await setup()
    await act(async () => hook.result.current.press())
    await hook.unmount()
    expect(recorder.release).toHaveBeenCalledTimes(1)

    let allow: (p: unknown) => void = () => {}
    jest.mocked(ExpoAudio.requestRecordingPermissionsAsync).mockReturnValueOnce(new Promise((r) => (allow = r)) as never)
    const other = await setup()
    await act(async () => other.hook.result.current.press())
    await other.hook.unmount()
    openRecorder.mockClear()
    jest.mocked(ExpoAudio.setAudioModeAsync).mockClear()
    await act(async () => allow({ granted: true }))
    expect(openRecorder).not.toHaveBeenCalled()
    // Nem deixa o som do aparelho em modo de gravação: ninguém mais o desligaria.
    expect(ExpoAudio.setAudioModeAsync).not.toHaveBeenCalled()
  })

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
