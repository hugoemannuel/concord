import { usePushToTalkStore } from '../../voice/store/pushToTalkStore'
import { useTalkButtonStore } from '../../voice/store/talkButtonStore'
import type { CallMedia } from './callMedia'
import { gateMic } from './micGate'

jest.mock('expo-secure-store')

const setMicEnabled = jest.fn().mockResolvedValue(undefined)
const media = gateMic({ setMicEnabled, disconnect: jest.fn().mockResolvedValue(undefined) } as unknown as CallMedia)
const talk = useTalkButtonStore.getState()
const settle = () => new Promise((resolve) => setImmediate(resolve))

beforeEach(async () => {
  usePushToTalkStore.setState({ mode: 'voice' })
  talk.close()
  await media.disconnect()
  setMicEnabled.mockClear()
})

describe('gateMic', () => {
  it('sem apertar para falar, o microfone segue o que a chamada pediu', async () => {
    await media.setMicEnabled(true)
    expect(setMicEnabled).toHaveBeenLastCalledWith(true)
  })

  it('no apertar para falar, só abre com o botão apertado', async () => {
    usePushToTalkStore.setState({ mode: 'push' })
    await media.setMicEnabled(true)
    expect(setMicEnabled).toHaveBeenLastCalledWith(false)
    talk.press()
    await settle()
    expect(setMicEnabled).toHaveBeenLastCalledWith(true)
    talk.close()
    await settle()
    expect(setMicEnabled).toHaveBeenLastCalledWith(false)
  })

  it('soltar com o microfone ainda abrindo (rede lenta) fecha assim que ele abre', async () => {
    usePushToTalkStore.setState({ mode: 'push' })
    await media.setMicEnabled(true)
    let opened = (): void => {}
    setMicEnabled.mockClear()
    setMicEnabled.mockImplementationOnce(() => new Promise<void>((resolve) => (opened = resolve)))
    talk.press()
    await settle()
    talk.close()
    await settle()
    expect(setMicEnabled.mock.calls).toEqual([[true]])
    opened()
    await settle()
    expect(setMicEnabled.mock.calls).toEqual([[true], [false]])
  })

  it('uma falha ao abrir não impede a próxima ordem', async () => {
    setMicEnabled.mockRejectedValueOnce(new Error('ocupado'))
    await expect(media.setMicEnabled(true)).rejects.toThrow('ocupado')
    await media.setMicEnabled(false)
    expect(setMicEnabled).toHaveBeenLastCalledWith(false)
  })

  it('mudo ou sem permissão de falar, apertar não abre', async () => {
    usePushToTalkStore.setState({ mode: 'push' })
    await media.setMicEnabled(false)
    talk.press()
    await settle()
    expect(setMicEnabled).not.toHaveBeenCalledWith(true)
  })

  it('trocar o modo no meio da chamada vale na hora', async () => {
    await media.setMicEnabled(true)
    usePushToTalkStore.setState({ mode: 'push' })
    await settle()
    expect(setMicEnabled).toHaveBeenLastCalledWith(false)
    usePushToTalkStore.setState({ mode: 'voice' })
    await settle()
    expect(setMicEnabled).toHaveBeenLastCalledWith(true)
  })

  it('fora de chamada, nada abre o microfone', async () => {
    usePushToTalkStore.setState({ mode: 'push' })
    await media.setMicEnabled(true)
    await media.disconnect()
    setMicEnabled.mockClear()
    talk.press()
    await settle()
    expect(setMicEnabled).not.toHaveBeenCalled()
  })
})
