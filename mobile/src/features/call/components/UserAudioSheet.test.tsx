import { fireEvent, render, screen } from '@testing-library/react-native'
import { useScreenShareStore } from '../store/screenShareStore'
import { useUserAudioStore } from '../store/userAudioStore'
import { useAuthStore } from '../../auth/store/authStore'
import { disableMaestro } from '../../music/api/music'
import { useServersStore } from '../../servers/store/serversStore'
import { UserAudioSheet } from './UserAudioSheet'

jest.mock('react-native-safe-area-context', () => ({ ...jest.requireActual('react-native-safe-area-context'), useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }))

jest.mock('../../music/api/music', () => ({ disableMaestro: jest.fn().mockResolvedValue(undefined) }))

const ana = { id: 'u1', username: 'ana', display_name: 'Ana' }
const audio = () => useUserAudioStore.getState().get('u1')

// Pedido do dono: no app não dava para abaixar nem silenciar o som de outra pessoa da chamada.
describe('UserAudioSheet', () => {
  beforeEach(() => useUserAudioStore.getState().reset())

  it('arrastar muda o volume, de 0 a 200%, e mostra a porcentagem', async () => {
    await render(<UserAudioSheet user={ana} onClose={jest.fn()} />)
    expect(screen.getByText('100%')).toBeOnTheScreen()
    const slider = screen.getByRole('adjustable', { name: 'Volume de Ana' })
    await fireEvent(slider, 'layout', { nativeEvent: { layout: { width: 200 } } })
    await fireEvent(slider, 'responderGrant', { nativeEvent: { locationX: 40 } })
    expect(audio().volume).toBe(0.4)
    await fireEvent(slider, 'responderMove', { nativeEvent: { locationX: 400 } })
    expect(audio().volume).toBe(2)
    expect(screen.getByText('200%')).toBeOnTheScreen()
  })

  it('quem está ao vivo ganha o volume da transmissão, separado da voz', async () => {
    useScreenShareStore.getState().setSharers(['u1'])
    await render(<UserAudioSheet user={ana} onClose={jest.fn()} />)
    await fireEvent.press(screen.getByRole('button', { name: 'Silenciar transmissão para você' }))
    expect(useUserAudioStore.getState().get('screen:u1').muted).toBe(true)
    expect(audio().muted).toBe(false)
    // Subir o volume de uma transmissão silenciada volta a ouvir.
    await fireEvent(screen.getByRole('adjustable', { name: /Volume da transmissão/ }), 'accessibilityAction', { nativeEvent: { actionName: 'increment' } })
    expect(useUserAudioStore.getState().get('screen:u1')).toEqual({ volume: 1.1, muted: false })
    useScreenShareStore.getState().reset()
  })

  it('na folha do Maestro, o dono do servidor pode tirá-lo (com confirmação); os outros não veem', async () => {
    const maestro = { id: 'bot-music:v1', username: '', display_name: 'Maestro', is_bot: true }
    useAuthStore.setState({ user: { id: 'me' } as never })
    useServersStore.setState({ servers: [{ id: 's1', owner_id: 'me' }] as never })
    const { rerender } = await render(<UserAudioSheet user={maestro} serverId="s1" onClose={jest.fn()} />)
    await fireEvent.press(screen.getByRole('menuitem', { name: 'Remover maestro' }))
    await fireEvent.press(screen.getByRole('button', { name: 'Remover' }))
    expect(disableMaestro).toHaveBeenCalledWith('s1')
    useServersStore.setState({ servers: [{ id: 's1', owner_id: 'outro' }] as never })
    await rerender(<UserAudioSheet user={maestro} serverId="s1" onClose={jest.fn()} />)
    expect(screen.queryByRole('menuitem', { name: 'Remover maestro' })).toBeNull()
  })

  it('silencia só para mim e desfaz', async () => {
    await render(<UserAudioSheet user={ana} onClose={jest.fn()} />)
    await fireEvent(screen.getByRole('switch', { name: 'Silenciar para mim' }), 'valueChange', true)
    expect(audio().muted).toBe(true)
    expect(screen.getByRole('switch', { name: 'Silenciar para mim' })).toBeChecked()
    await fireEvent(screen.getByRole('switch', { name: 'Silenciar para mim' }), 'valueChange', false)
    expect(audio().muted).toBe(false)
  })

  it('o leitor de tela ajusta o volume pelo controle deslizante', async () => {
    await render(<UserAudioSheet user={ana} onClose={jest.fn()} />)
    const slider = screen.getByRole('adjustable', { name: 'Volume de Ana' })
    await fireEvent(slider, 'accessibilityAction', { nativeEvent: { actionName: 'decrement' } })
    expect(audio().volume).toBe(0.9)
    await fireEvent(slider, 'accessibilityAction', { nativeEvent: { actionName: 'increment' } })
    expect(audio().volume).toBe(1)
  })
})
