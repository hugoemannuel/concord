import { fireEvent, render, screen } from '@testing-library/react-native'
import { act } from 'react'
import { useAuthStore } from '../../auth/store/authStore'
import { deleteServerSound } from '../../expressions/api/expressions'
import { Perm } from '../../servers/lib/permissions'
import { useCallSessionStore } from '../../call/store/callSessionStore'
import { useSoundboardStore } from '../store/soundboardStore'
import { SoundboardSheet } from './SoundboardSheet'

jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }))
const mockTrigger = jest.fn()
const mockPreview = jest.fn()
jest.mock('../lib/soundboardEvents', () => ({ triggerSound: (id: string) => mockTrigger(id), previewSound: (sound: unknown) => mockPreview(sound) }))
jest.mock('../../expressions/api/expressions', () => ({ deleteServerSound: jest.fn().mockResolvedValue(undefined), uploadServerSound: jest.fn() }))
let mockPerms = 0
jest.mock('../../servers/hooks/useServerSettingsAccess', () => ({ useServerSettingsAccess: () => ({ can: (perm: number) => (mockPerms & perm) !== 0 }) }))
const mockLoad = jest.fn(() => Promise.resolve())
const mockToggle = jest.fn(() => Promise.resolve())

const snd = (id: string, name: string, server_id = 's1') => ({ id, name, server_id, emoji: '🔊', duration_ms: 1000 })

beforeEach(() => {
  jest.clearAllMocks()
  mockPerms = 0
  useCallSessionStore.setState({ serverId: 's2' })
  useSoundboardStore.setState({
    ...useSoundboardStore.getInitialState(),
    loaded: true,
    groups: [
      { server_id: 's1', server_name: 'Um', sounds: [snd('a', 'Aplausos'), snd('b', 'Buzina')] },
      { server_id: 's2', server_name: 'Dois', sounds: [snd('c', 'Corneta', 's2')] }
    ],
    favorites: [snd('b', 'Buzina')],
    load: mockLoad,
    toggleFavorite: mockToggle
  })
})

describe('SoundboardSheet', () => {
  it('abre carregando e mostra favoritos e servidores (o da chamada primeiro)', async () => {
    await render(<SoundboardSheet onClose={jest.fn()} />)
    expect(mockLoad).toHaveBeenCalled()
    const headers = screen.getAllByRole('header').map((h) => h.props.children)
    expect(headers).toEqual(['Mesa de sons', 'Favoritos', 'Dois', 'Um'])
  })

  it('tocar um som envia; segurar abre as opções e favorita', async () => {
    await render(<SoundboardSheet onClose={jest.fn()} />)
    await fireEvent.press(screen.getByRole('button', { name: /Corneta/ }))
    expect(mockTrigger).toHaveBeenCalledWith('c')
    await fireEvent(screen.getByRole('button', { name: /Aplausos/ }), 'longPress')
    await fireEvent.press(screen.getByRole('menuitem', { name: 'Ouvir prévia' }))
    expect(mockPreview).toHaveBeenCalledWith(expect.objectContaining({ id: 'a' }))
    expect(screen.queryByRole('menuitem', { name: 'Excluir som' })).toBeNull()
    await fireEvent.press(screen.getByRole('menuitem', { name: 'Favoritar som' }))
    expect(mockToggle).toHaveBeenCalledWith('a')
  })

  it('busca filtra', async () => {
    await render(<SoundboardSheet onClose={jest.fn()} />)
    await act(async () => await fireEvent.changeText(screen.getByLabelText('Buscar som'), 'apla'))
    expect(screen.queryByRole('button', { name: /Corneta/ })).toBeNull()
    expect(screen.getByRole('button', { name: /Aplausos/ })).toBeOnTheScreen()
  })

  it('quem enviou exclui, com confirmação', async () => {
    useAuthStore.setState({ user: { id: 'me' } as never })
    useSoundboardStore.setState({ groups: [{ server_id: 's2', server_name: 'Dois', sounds: [{ ...snd('c', 'Corneta', 's2'), uploader_id: 'me' }] }], favorites: [] })
    await render(<SoundboardSheet onClose={jest.fn()} />)
    await fireEvent(screen.getByRole('button', { name: /Corneta/ }), 'longPress')
    await fireEvent.press(screen.getByRole('menuitem', { name: 'Excluir som' }))
    await fireEvent.press(screen.getByRole('button', { name: 'Excluir som' }))
    expect(deleteServerSound).toHaveBeenCalledWith('s2', 'c')
  })

  it('com permissão no servidor da chamada, envia um som novo', async () => {
    mockPerms = Perm.ADD_SOUNDS
    await render(<SoundboardSheet onClose={jest.fn()} />)
    await fireEvent.press(screen.getByRole('button', { name: 'Adicionar som' }))
    expect(screen.getByText('Adicionar som à mesa de áudio')).toBeOnTheScreen()
  })

  it('sem nenhum som: diz isso (e, para quem pode, como enviar)', async () => {
    useSoundboardStore.setState({ groups: [], favorites: [] })
    await render(<SoundboardSheet onClose={jest.fn()} />)
    expect(screen.getByText('Nenhum som neste servidor ainda.')).toBeOnTheScreen()
  })

  it('o volume da mesa muda no controle, sem passar de 100%', async () => {
    useSoundboardStore.setState({ volume: 0.9 })
    await render(<SoundboardSheet onClose={jest.fn()} />)
    const slider = screen.getByRole('adjustable', { name: 'Volume da mesa' })
    await fireEvent(slider, 'accessibilityAction', { nativeEvent: { actionName: 'increment' } })
    await fireEvent(slider, 'accessibilityAction', { nativeEvent: { actionName: 'increment' } })
    expect(useSoundboardStore.getState().volume).toBe(1)
  })
})
