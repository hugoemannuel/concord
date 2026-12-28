import { act, fireEvent, render, screen } from '@testing-library/react-native'
import { createAudioPlayer } from 'expo-audio'
import type { Attachment } from '../api/messages'
import { AudioPlayer } from './AudioPlayer'

jest.mock('../store/mediaToken', () => ({ ensureMediaToken: jest.fn().mockResolvedValue('tk'), invalidateMediaToken: jest.fn() }))

type Listener = (s: { playing: boolean; currentTime: number; duration: number; didJustFinish: boolean; isLoaded?: boolean; error?: string }) => void
function fakePlayer() {
  let listener: Listener = () => {}
  const p = {
    playing: false,
    play: jest.fn(() => {
      p.playing = true
      listener({ playing: true, currentTime: 0, duration: 7, didJustFinish: false })
    }),
    pause: jest.fn(() => {
      p.playing = false
    }),
    seekTo: jest.fn(),
    remove: jest.fn(),
    addListener: jest.fn((_e: string, l: Listener) => ((listener = l), { remove: jest.fn() })),
    emit: (s: Parameters<Listener>[0]) => listener(s)
  }
  return p
}

const audio: Attachment = { id: 'a1', kind: 'audio', content_type: 'audio/mp4', filename: 'gravacao.m4a', size_bytes: 10, duration_ms: 7000 }

describe('AudioPlayer', () => {
  it('só baixa no primeiro toque; toca, mostra o tempo e pausa', async () => {
    const p = fakePlayer()
    jest.mocked(createAudioPlayer).mockReturnValue(p as never)
    await render(<AudioPlayer attachment={audio} />)
    expect(screen.getByText('0:00 / 0:07')).toBeOnTheScreen()
    expect(createAudioPlayer).not.toHaveBeenCalled()
    await fireEvent.press(screen.getByRole('button', { name: 'Tocar' }))
    await screen.findByRole('button', { name: 'Pausar' })
    expect(createAudioPlayer).toHaveBeenCalledWith(expect.stringContaining('a1'))
    await act(async () => p.emit({ playing: true, currentTime: 3, duration: 7, didJustFinish: false }))
    expect(screen.getByText('0:03 / 0:07')).toBeOnTheScreen()
    await fireEvent.press(screen.getByRole('button', { name: 'Pausar' }))
    expect(p.pause).toHaveBeenCalled()
  })

  it('quando acaba, volta ao começo', async () => {
    const p = fakePlayer()
    jest.mocked(createAudioPlayer).mockReturnValue(p as never)
    await render(<AudioPlayer attachment={audio} />)
    await fireEvent.press(screen.getByRole('button', { name: 'Tocar' }))
    await screen.findByRole('button', { name: 'Pausar' })
    await act(async () => p.emit({ playing: false, currentTime: 7, duration: 7, didJustFinish: true }))
    expect(p.seekTo).toHaveBeenCalledWith(0)
  })

  it('tocar ou arrastar na barra pula para o ponto; antes de baixar, já começa dele', async () => {
    const p = fakePlayer()
    jest.mocked(createAudioPlayer).mockReturnValue(p as never)
    await render(<AudioPlayer attachment={audio} />)
    const bar = screen.getByTestId('audio-barra')
    const at = (locationX: number) => ({ nativeEvent: { locationX } })
    await fireEvent(bar, 'layout', { nativeEvent: { layout: { width: 100 } } })
    await fireEvent(bar, 'responderGrant', at(10))
    await fireEvent(bar, 'responderMove', at(80))
    await fireEvent(bar, 'responderRelease', at(50))
    expect(screen.getByText('0:03 / 0:07')).toBeOnTheScreen()
    await screen.findByRole('button', { name: 'Pausar' })
    await act(async () => p.emit({ playing: true, currentTime: 0, duration: 7, didJustFinish: false, isLoaded: true }))
    expect(p.seekTo).toHaveBeenLastCalledWith(3.5)
    await fireEvent(bar, 'responderRelease', at(100))
    expect(p.seekTo).toHaveBeenLastCalledWith(7)
  })

  it('falhou: tenta de novo sozinho uma vez, do mesmo ponto; depois oferece "Tentar de novo"', async () => {
    const p = fakePlayer()
    jest.mocked(createAudioPlayer).mockReturnValue(p as never)
    await render(<AudioPlayer attachment={audio} />)
    await fireEvent.press(screen.getByRole('button', { name: 'Tocar' }))
    await screen.findByRole('button', { name: 'Pausar' })
    const status = { playing: true, currentTime: 4, duration: 7, didJustFinish: false, isLoaded: true }
    await act(async () => p.emit(status))
    await act(async () => p.emit({ ...status, currentTime: 0, error: 'x' }))
    await act(async () => p.emit({ ...status, currentTime: 0 }))
    expect(p.seekTo).toHaveBeenLastCalledWith(4)
    await act(async () => p.emit({ ...status, error: 'x' }))
    expect(screen.getByText('Indisponível')).toBeOnTheScreen()
    await fireEvent.press(screen.getByRole('button', { name: 'Tentar de novo' }))
    expect(await screen.findByRole('button', { name: 'Pausar' })).toBeOnTheScreen()
  })
})
