import * as SecureStore from 'expo-secure-store'
import { useVoiceProcessingStore } from '../../voice/store/voiceProcessingStore'
import { bindVoiceProcessing } from './voiceProcessingSync'

jest.mock('expo-secure-store')

const store = jest.mocked(SecureStore)
const ALL_ON = { noiseSuppression: true, echoCancellation: true, autoGainControl: true }
const flush = () => new Promise((r) => setImmediate(r))

describe('bindVoiceProcessing', () => {
  let off: () => void = () => {}
  beforeEach(() => {
    useVoiceProcessingStore.setState(useVoiceProcessingStore.getInitialState(), true)
    store.getItemAsync.mockResolvedValue(null)
    store.setItemAsync.mockResolvedValue()
  })
  afterEach(() => off())

  it('manda à mídia o que vale agora e depois o que estava salvo no aparelho', async () => {
    store.getItemAsync.mockResolvedValue(JSON.stringify({ noiseSuppression: false }))
    const media = { setMicProcessing: jest.fn().mockResolvedValue(undefined) }
    off = bindVoiceProcessing(media)
    expect(media.setMicProcessing).toHaveBeenNthCalledWith(1, ALL_ON)
    await flush()
    expect(media.setMicProcessing).toHaveBeenLastCalledWith({ ...ALL_ON, noiseSuppression: false })
  })

  it('mudar uma chave nas Configurações reaplica na hora (no meio da chamada)', async () => {
    const media = { setMicProcessing: jest.fn().mockResolvedValue(undefined) }
    off = bindVoiceProcessing(media)
    await flush()
    media.setMicProcessing.mockClear()
    await useVoiceProcessingStore.getState().set('echoCancellation', false)
    expect(media.setMicProcessing).toHaveBeenCalledTimes(1)
    expect(media.setMicProcessing).toHaveBeenCalledWith({ ...ALL_ON, echoCancellation: false })
  })

  it('carregar o salvo igual ao atual não reinicia o microfone à toa', async () => {
    const media = { setMicProcessing: jest.fn().mockResolvedValue(undefined) }
    off = bindVoiceProcessing(media)
    await flush()
    expect(media.setMicProcessing).toHaveBeenCalledTimes(1)
  })

  it('desligar para de ouvir; falha da mídia não derruba nada', async () => {
    const media = { setMicProcessing: jest.fn().mockRejectedValue(new Error('sem microfone')) }
    off = bindVoiceProcessing(media)
    await flush()
    off()
    await useVoiceProcessingStore.getState().set('autoGainControl', false)
    expect(media.setMicProcessing).toHaveBeenCalledTimes(1)
  })
})
