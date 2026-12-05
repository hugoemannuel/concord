import * as SecureStore from 'expo-secure-store'
import { useVoiceProcessingStore } from './voiceProcessingStore'

jest.mock('expo-secure-store')

const store = jest.mocked(SecureStore)
const memory = new Map<string, string>()
const KEY = 'salinha-voice-processing'
const reset = () => useVoiceProcessingStore.setState(useVoiceProcessingStore.getInitialState(), true)
const state = () => useVoiceProcessingStore.getState()
const settings = () => {
  const { noiseSuppression, echoCancellation, autoGainControl } = state()
  return { noiseSuppression, echoCancellation, autoGainControl }
}

describe('voiceProcessingStore', () => {
  beforeEach(() => {
    memory.clear()
    reset()
    store.getItemAsync.mockImplementation(async (k) => memory.get(k) ?? null)
    store.setItemAsync.mockImplementation(async (k, v) => void memory.set(k, v))
  })

  it('começa com supressão de ruído, cancelamento de eco e ganho automático ligados', () => {
    expect(settings()).toEqual({ noiseSuppression: true, echoCancellation: true, autoGainControl: true })
  })

  it('mudar uma chave vale na hora e fica salva no aparelho', async () => {
    await state().set('noiseSuppression', false)
    expect(settings()).toEqual({ noiseSuppression: false, echoCancellation: true, autoGainControl: true })
    expect(JSON.parse(memory.get(KEY) ?? '{}')).toEqual({ noiseSuppression: false, echoCancellation: true, autoGainControl: true })
  })

  it('ao abrir o app volta o que estava salvo; valor estranho ou ausente fica ligado', async () => {
    memory.set(KEY, JSON.stringify({ noiseSuppression: false, echoCancellation: 'nao', autoGainControl: false }))
    await state().hydrate()
    expect(settings()).toEqual({ noiseSuppression: false, echoCancellation: true, autoGainControl: false })
  })

  it('sem nada salvo, JSON quebrado ou Keystore indisponível: tudo ligado', async () => {
    memory.set(KEY, '{quebrado')
    await state().hydrate()
    expect(settings()).toEqual({ noiseSuppression: true, echoCancellation: true, autoGainControl: true })
    store.getItemAsync.mockRejectedValueOnce(new Error('keystore'))
    await state().hydrate()
    expect(settings().noiseSuppression).toBe(true)
  })

  it('falha ao salvar não desfaz a escolha (vale até fechar o app)', async () => {
    store.setItemAsync.mockRejectedValueOnce(new Error('keystore'))
    await state().set('autoGainControl', false)
    expect(state().autoGainControl).toBe(false)
  })
})
