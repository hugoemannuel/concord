import { fireEvent, render, screen } from '@testing-library/react-native'
import { useAuthStore } from '../../auth/store/authStore'
import { removeQueueItem, setVideoWatching, skipMusic, swapQueueItems, type MusicItem, type MusicState } from '../api/music'
import { useToastStore } from '../../../shared/store/toastStore'
import { useMusicPrefsStore } from '../store/musicPrefsStore'
import { useMusicStore } from '../store/musicStore'
import { MusicPanel } from './MusicPanel'

jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }))
jest.mock('../api/music', () => ({ skipMusic: jest.fn().mockResolvedValue({}), removeQueueItem: jest.fn().mockResolvedValue(undefined), swapQueueItems: jest.fn().mockResolvedValue(undefined), setVideoWatching: jest.fn().mockResolvedValue(undefined), musicVideoUrl: (id: string, token: string) => `/video/${id}?${token}`, getMusicState: jest.fn(), getMusicPresence: jest.fn() }))

jest.mock('expo-secure-store')
jest.mock('../../chat/store/mediaToken', () => ({ ensureMediaToken: () => Promise.resolve('t') }))
const mockEnterFullscreen = jest.fn().mockResolvedValue(undefined)
jest.mock('expo-video', () => {
  const { forwardRef, useImperativeHandle } = jest.requireActual('react')
  const { View } = jest.requireActual('react-native')
  const player = { play: jest.fn(), addListener: () => ({ remove: () => {} }) }
  const VideoView = forwardRef(({ testID, surfaceType }: { testID: string; surfaceType?: string }, ref: unknown) => {
    useImperativeHandle(ref, () => ({ enterFullscreen: mockEnterFullscreen }))
    return <View testID={testID} accessibilityValue={{ text: surfaceType ?? '' }} />
  })
  return { useVideoPlayer: () => player, VideoView }
})

const item = (id: string, by: string): MusicItem => ({
  id,
  video_id: id,
  title: `Música ${id}`,
  artist: 'Artista',
  thumbnail: '',
  duration_ms: 125_000,
  requested_by: { id: by, username: by, display_name: by },
  has_video: false,
  video_ready: false
})
const state = (over: Partial<MusicState> = {}): MusicState => ({
  call_id: 'c1',
  channel_id: 'v1',
  server_id: 's1',
  server_time: Date.now(),
  now: { item: item('1', 'me'), started_at: Date.now() - 30_000 },
  queue: [],
  skip: { votes: 1, needed: 2, voters: [] },
  ...over
})
const open = (s: MusicState | null) => useMusicStore.setState({ state: s, panelOpen: true, serverOffsetMs: 0 })

describe('MusicPanel', () => {
  beforeEach(() => {
    jest.clearAllMocks()
    useMusicPrefsStore.setState({ ducking: true, video: true })
    useAuthStore.setState({ user: { id: 'me', username: 'me', display_name: 'Eu', email: 'e@e.co' } })
  })

  it('fechado ou sem estado, nada aparece', async () => {
    useMusicStore.setState({ state: state(), panelOpen: false })
    await render(<MusicPanel serverId="s1" />)
    expect(screen.queryByText('Tocando agora')).toBeNull()
  })

  it('mostra a faixa, a duração e, sendo minha, o botão Pular', async () => {
    open(state())
    await render(<MusicPanel serverId="s1" />)
    expect(screen.getByText('Música 1')).toBeOnTheScreen()
    expect(screen.getByText('2:05')).toBeOnTheScreen()
    await fireEvent.press(screen.getByRole('button', { name: 'Pular' }))
    expect(skipMusic).toHaveBeenCalledWith('s1')
  })

  it('música dos outros: votar para pular, e já votei desativa', async () => {
    open(state({ now: { item: item('1', 'outro'), started_at: Date.now() } }))
    const { unmount } = await render(<MusicPanel serverId="s1" />)
    expect(screen.getByRole('button', { name: 'Votar para pular · 1/2' })).toBeEnabled()
    await unmount()
    open(state({ now: { item: item('1', 'outro'), started_at: Date.now() }, skip: { votes: 1, needed: 2, voters: ['me'] } }))
    await render(<MusicPanel serverId="s1" />)
    expect(screen.getByRole('button', { name: 'Votar para pular · 1/2' })).toBeDisabled()
  })

  it('fila vazia mostra a dica; com mais de 3, "Ver mais" expande e "Ver menos" recolhe', async () => {
    open(state())
    const { unmount } = await render(<MusicPanel serverId="s1" />)
    expect(screen.getByText('Nada na fila. Use /play')).toBeOnTheScreen()
    await unmount()
    open(state({ queue: ['a', 'b', 'c', 'd', 'e'].map((id) => item(id, 'outro')) }))
    await render(<MusicPanel serverId="s1" />)
    expect(screen.queryByText('Música e')).toBeNull()
    await fireEvent.press(screen.getByRole('button', { name: 'Ver mais (2)' }))
    expect(screen.getByText('Música e')).toBeOnTheScreen()
    await fireEvent.press(screen.getByRole('button', { name: 'Ver menos' }))
    expect(screen.queryByText('Música e')).toBeNull()
  })

  it('só as minhas músicas têm botão de remover', async () => {
    open(state({ queue: [item('a', 'me'), item('b', 'outro')] }))
    await render(<MusicPanel serverId="s1" />)
    expect(screen.queryByRole('button', { name: 'Remover Música b' })).toBeNull()
    await fireEvent.press(screen.getByRole('button', { name: 'Remover Música a' }))
    expect(removeQueueItem).toHaveBeenCalledWith('s1', 'a')
  })

  it('troca uma música minha com a minha mais próxima; sem outra minha, não há o que mover', async () => {
    open(state({ queue: [item('a', 'me'), item('b', 'outro'), item('c', 'me')] }))
    await render(<MusicPanel serverId="s1" />)
    expect(screen.queryByRole('button', { name: 'Mover Música a para cima' })).toBeNull()
    expect(screen.queryByRole('button', { name: /Mover Música b/ })).toBeNull()
    await fireEvent.press(screen.getByRole('button', { name: 'Mover Música c para cima' }))
    expect(swapQueueItems).toHaveBeenCalledWith('s1', 'c', 'a')
  })

  it('ação recusada pelo servidor avisa', async () => {
    jest.mocked(removeQueueItem).mockRejectedValueOnce(new Error('rede'))
    open(state({ queue: [item('a', 'me')] }))
    await render(<MusicPanel serverId="s1" />)
    await fireEvent.press(screen.getByRole('button', { name: 'Remover Música a' }))
    expect(useToastStore.getState().current?.text).toBe('Falha na operação.')
  })

  it('com vídeo, conta que estou vendo e mostra; desligar no painel volta para a capa e avisa', async () => {
    open(state({ now: { item: { ...item('1', 'me'), has_video: true, video_ready: true }, started_at: Date.now() } }))
    await render(<MusicPanel serverId="s1" />)
    const video = await screen.findByTestId('music-video')
    expect(video.props.accessibilityValue.text).toBe('textureView')
    const box = screen.getByTestId('music-video-caixa')
    expect(box.props.onStartShouldSetResponder()).toBe(true)
    expect(box.props.onResponderTerminationRequest()).toBe(true)
    await fireEvent.press(screen.getByRole('button', { name: 'Tela cheia' }))
    expect(mockEnterFullscreen).toHaveBeenCalled()
    expect(setVideoWatching).toHaveBeenLastCalledWith('s1', true)
    await fireEvent(screen.getByRole('switch', { name: 'Mostrar vídeo no painel' }), 'valueChange', false)
    expect(screen.queryByTestId('music-video')).toBeNull()
    expect(setVideoWatching).toHaveBeenLastCalledWith('s1', false)
    expect(useMusicPrefsStore.getState().video).toBe(false)
  })

  it('fechar esconde o painel', async () => {
    open(state())
    await render(<MusicPanel serverId="s1" />)
    await fireEvent.press(screen.getByRole('button', { name: 'Fechar' }))
    expect(useMusicStore.getState().panelOpen).toBe(false)
  })
})
