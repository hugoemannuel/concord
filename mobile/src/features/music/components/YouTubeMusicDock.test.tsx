import { act, fireEvent, render, screen } from '@testing-library/react-native'
import { AppState, Linking } from 'react-native'
import type { MusicItem, MusicState } from '../api/music'
import { useMusicStore } from '../store/musicStore'
import { useYouTubeMusicStore } from '../store/youtubeMusicStore'
import { YOUTUBE_ORIGIN } from '../lib/youtubePlayer'
import { YouTubeMusicDock } from './YouTubeMusicDock'

jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }))
jest.mock('expo-secure-store')

const state = (id: string, embed: boolean): MusicState => ({
  call_id: 'c1',
  channel_id: 'v1',
  server_id: 's1',
  server_time: Date.now(),
  now: { item: { id, video_id: 'kXYiU_JCYtU', title: `Música ${id}`, embed, requested_by: { id: 'u' } } as MusicItem, started_at: Date.now() - 30_000 },
  queue: [],
  skip: { votes: 0, needed: 1, voters: [] }
})
const show = (s: MusicState | null) => act(async () => useMusicStore.setState({ state: s, serverOffsetMs: 0 }))
const news = (info: unknown) => ({ nativeEvent: { data: JSON.stringify({ origin: YOUTUBE_ORIGIN, data: JSON.stringify(info) }) } })

describe('YouTubeMusicDock', () => {
  beforeEach(() => {
    useMusicStore.setState({ state: null })
    useYouTubeMusicStore.setState({ stoppedId: null })
  })

  it('só aparece na música que depende do player, do ponto em que ela está', async () => {
    await render(<YouTubeMusicDock />)
    await show(state('1', false))
    expect(screen.queryByTestId('youtube-music')).toBeNull()
    await show(state('2', true))
    expect(screen.getByText('Música 2')).toBeOnTheScreen()
    expect(screen.getByTestId('webview').props.source.html).toMatch(/start=(29|30)/)
  })

  it('parar de ouvir vale só para esta música', async () => {
    await render(<YouTubeMusicDock />)
    await show(state('1', true))
    await act(async () => {
      fireEvent.press(screen.getByLabelText('Parar de ouvir'))
    })
    expect(screen.queryByTestId('youtube-music')).toBeNull()
    await show(state('2', true))
    expect(screen.getByTestId('youtube-music')).toBeOnTheScreen()
  })

  it('pede o play quando o celular segura a música e some com o aviso quando ela toca', async () => {
    await render(<YouTubeMusicDock />)
    await show(state('1', true))
    const web = screen.getByTestId('webview')
    await act(async () => web.props.onMessage(news({ event: 'onAutoplayBlocked' })))
    expect(screen.getByText('Dê play no vídeo para ouvir junto.')).toBeOnTheScreen()
    await act(async () => web.props.onMessage(news({ event: 'infoDelivery', info: { playerState: 1 } })))
    expect(screen.queryByText('Dê play no vídeo para ouvir junto.')).toBeNull()
  })

  it('link do player abre fora do app', async () => {
    const open = jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined)
    await render(<YouTubeMusicDock />)
    await show(state('1', true))
    const allow = screen.getByTestId('webview').props.onShouldStartLoadWithRequest
    expect(allow({ url: 'about:blank' })).toBe(true)
    expect(allow({ url: 'https://www.youtube.com/watch?v=kXYiU_JCYtU' })).toBe(false)
    expect(open).toHaveBeenCalledTimes(1)
  })

  it('escuta a saída e a volta do app e solta tudo ao fechar', async () => {
    const remove = jest.fn()
    const listen = jest.spyOn(AppState, 'addEventListener').mockReturnValue({ remove } as never)
    await render(<YouTubeMusicDock />)
    await show(state('1', true))
    const change = listen.mock.calls.at(-1)![1]
    act(() => {
      change('background')
      change('active')
    })
    await show(null)
    expect(remove).toHaveBeenCalled()
    listen.mockRestore()
  })
})
