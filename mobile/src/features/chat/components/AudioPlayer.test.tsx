import { act, fireEvent, render, screen } from '@testing-library/react-native'
import { createAudioPlayer } from 'expo-audio'
import type { Attachment } from '../api/messages'
import { AudioPlayer } from './AudioPlayer'

jest.mock('../store/mediaToken', () => ({ ensureMediaToken: jest.fn().mockResolvedValue('tk'), invalidateMediaToken: jest.fn() }))

type Listener = (s: { playing: boolean; currentTime: number; duration: number; didJustFinish: boolean }) => void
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
})
