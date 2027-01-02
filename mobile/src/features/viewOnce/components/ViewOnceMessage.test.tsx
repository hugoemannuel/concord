import { fireEvent, render, screen, waitFor } from '@testing-library/react-native'
import { Linking } from 'react-native'
import { ApiError } from '../../../shared/api/client'
import { useAuthStore } from '../../auth/store/authStore'
import type { Message } from '../../chat/api/messages'
import { openViewOnce } from '../api/viewOnce'
import { ViewOnceMessage } from './ViewOnceMessage'

jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }))
const mockPlay = jest.fn()
jest.mock('expo-secure-store', () => ({ getItem: () => null }))
jest.mock('expo', () => ({ useEvent: (_player: unknown, _name: string, initial: unknown) => initial }))
jest.mock('expo-video', () => ({
  useVideoPlayer: (src: string, setup: (p: { play: () => void }) => void) => {
    setup({ play: mockPlay })
    return { src, status: 'readyToPlay' }
  },
  VideoView: (props: { testID: string; player: { src: string }; surfaceType?: string }) => {
    const { View } = jest.requireActual('react-native')
    return <View testID={props.testID} accessibilityLabel={props.player.src} accessibilityValue={{ text: props.surfaceType ?? '' }} />
  }
}))
jest.mock('../api/viewOnce', () => ({ openViewOnce: jest.fn() }))

const msg = (over: Partial<NonNullable<Message['view_once']>> = {}, author = 'ana'): Message => ({
  id: 'm1',
  author_id: author,
  content: '',
  created_at: '2026-12-01T10:00:00Z',
  view_once: { id: 'a1', kind: 'image', viewer_ids: [], gone: false, recipient_ids: ['eu', 'ana', 'bia'], recipient_count: 1, ...over }
})

beforeEach(() => {
  jest.clearAllMocks()
  useAuthStore.setState({ user: { id: 'eu' } as never })
})

describe('ViewOnceMessage', () => {
  it('confirma, abre a foto em tela cheia e, ao fechar, vira "Aberta"', async () => {
    jest.mocked(openViewOnce).mockResolvedValue({ token: 'tk', expires_at: '' })
    await render(<ViewOnceMessage message={msg()} />)
    await fireEvent.press(screen.getByRole('button', { name: 'Abrir foto de visualização única' }))
    expect(screen.getByText('Esta foto só pode ser vista uma vez. Ao fechar, ela some.')).toBeOnTheScreen()
    await fireEvent.press(screen.getByRole('button', { name: 'Ver' }))
    const photo = await screen.findByTestId('visualizacao-unica')
    expect(photo.props.source.uri).toMatch(/\/media\/a1\?token=tk$/)
    await fireEvent.press(screen.getByRole('button', { name: 'Fechar' }))
    await waitFor(() => expect(screen.getByText('Aberta')).toBeOnTheScreen())
  })

  it('vídeo toca dentro do app (o endereço com o token não vai para fora) e some ao fechar', async () => {
    const outside = jest.spyOn(Linking, 'openURL')
    jest.mocked(openViewOnce).mockResolvedValue({ token: 'tk', expires_at: '' })
    await render(<ViewOnceMessage message={msg({ kind: 'video' })} />)
    await fireEvent.press(screen.getByRole('button', { name: 'Abrir vídeo de visualização única' }))
    await fireEvent.press(screen.getByRole('button', { name: 'Ver' }))
    const video = await screen.findByTestId('visualizacao-unica-video')
    expect(video.props.accessibilityLabel).toMatch(/\/media\/a1\?token=tk$/)
    expect(video.props.accessibilityValue.text).toBe('textureView')
    expect(mockPlay).toHaveBeenCalled()
    expect(outside).not.toHaveBeenCalled()
    await fireEvent.press(screen.getByRole('button', { name: 'Fechar' }))
    await waitFor(() => expect(screen.getByText('Aberta')).toBeOnTheScreen())
  })

  it('cancelar não abre nada', async () => {
    await render(<ViewOnceMessage message={msg()} />)
    await fireEvent.press(screen.getByRole('button', { name: 'Abrir foto de visualização única' }))
    await fireEvent.press(screen.getByRole('button', { name: 'Cancelar' }))
    expect(openViewOnce).not.toHaveBeenCalled()
    expect(screen.getByRole('button', { name: 'Abrir foto de visualização única' })).toBeOnTheScreen()
  })

  it('servidor diz que já foi (410): vira "Expirou"', async () => {
    jest.mocked(openViewOnce).mockRejectedValue(new ApiError(410, 'gone'))
    await render(<ViewOnceMessage message={msg()} />)
    await fireEvent.press(screen.getByRole('button', { name: 'Abrir foto de visualização única' }))
    await fireEvent.press(screen.getByRole('button', { name: 'Ver' }))
    await waitFor(() => expect(screen.getByText('Expirou')).toBeOnTheScreen())
  })

  it('o autor vê o andamento, sem botão', async () => {
    await render(<ViewOnceMessage message={msg({ recipient_count: 3, viewer_ids: ['ana'] }, 'eu')} />)
    expect(screen.getByText('Foto de visualização única · Vista por 1 de 3')).toBeOnTheScreen()
    expect(screen.queryByRole('button')).toBeNull()
  })
})
