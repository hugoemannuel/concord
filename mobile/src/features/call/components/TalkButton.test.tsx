import { fireEvent, render, screen } from '@testing-library/react-native'
import { usePushToTalkStore } from '../../voice/store/pushToTalkStore'
import { useTalkButtonStore } from '../../voice/store/talkButtonStore'
import { useVoiceControlsStore } from '../../voice/store/voiceControlsStore'
import { usePublishStore } from '../store/publishStore'
import { TalkButton } from './TalkButton'

jest.mock('expo-secure-store')

const open = () => useTalkButtonStore.getState().open

beforeEach(() => {
  usePushToTalkStore.setState({ mode: 'push', releaseMs: 0 })
  useVoiceControlsStore.setState({ muted: false, deafened: false })
  usePublishStore.getState().reset()
  useTalkButtonStore.getState().close()
})

describe('TalkButton', () => {
  it('só aparece no modo apertar para falar', async () => {
    usePushToTalkStore.setState({ mode: 'voice' })
    await render(<TalkButton />)
    expect(screen.queryByRole('button')).toBeNull()
  })

  it('segurar abre o microfone e soltar fecha', async () => {
    jest.useFakeTimers()
    await render(<TalkButton />)
    await fireEvent(screen.getByRole('button', { name: 'Segure para falar' }), 'responderGrant')
    expect(open()).toBe(true)
    await fireEvent(screen.getByRole('button', { name: 'Microfone aberto' }), 'responderRelease')
    jest.runOnlyPendingTimers()
    expect(open()).toBe(false)
    jest.useRealTimers()
  })

  it('sair da tela segurando fecha na hora', async () => {
    const view = await render(<TalkButton compact />)
    await fireEvent(screen.getByRole('button'), 'responderGrant')
    await view.unmount()
    expect(open()).toBe(false)
  })

  it('mudo: o toque ativa o microfone, sem abrir', async () => {
    useVoiceControlsStore.setState({ muted: true })
    await render(<TalkButton />)
    await fireEvent(screen.getByRole('button', { name: 'Microfone mudo: toque para ativar' }), 'responderGrant')
    expect(useVoiceControlsStore.getState().muted).toBe(false)
    expect(open()).toBe(false)
  })

  it('pelo leitor de tela, um toque abre e outro fecha', async () => {
    jest.useFakeTimers()
    await render(<TalkButton />)
    await fireEvent(screen.getByRole('button'), 'accessibilityAction', { nativeEvent: { actionName: 'activate' } })
    expect(open()).toBe(true)
    await fireEvent(screen.getByRole('button'), 'accessibilityAction', { nativeEvent: { actionName: 'activate' } })
    jest.runOnlyPendingTimers()
    expect(open()).toBe(false)
    jest.useRealTimers()
  })
})
