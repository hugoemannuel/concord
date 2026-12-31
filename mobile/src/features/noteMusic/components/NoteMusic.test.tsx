import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native'
import * as DocumentPicker from 'expo-document-picker'
import { useScreenSeen } from '../../../shared/hooks/useScreenSeen'
import { readSoundDuration } from '../../expressions/lib/soundUpload'
import type { ClipBridge } from '../lib/clipBridge'
import { playSource } from '../lib/clipOutput'
import type { NoteMusicTarget } from '../lib/target'
import { useNoteMusicPlayer } from '../store/noteMusicPlayerStore'
import { NoteMusicPlayer } from './NoteMusicPlayer'
import { NoteMusicRow } from './NoteMusicRow'

const mockBridge: jest.Mocked<ClipBridge> = {
  receive: jest.fn(),
  open: jest.fn(),
  cut: jest.fn(),
  dispose: jest.fn(),
  restart: jest.fn()
}
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }))
jest.mock('expo-document-picker', () => ({ getDocumentAsync: jest.fn() }))
jest.mock('expo-file-system', () => ({ File: jest.fn(() => ({ base64: async () => 'AAAA' })), Paths: { cache: '/cache' } }))
jest.mock('../../expressions/lib/soundUpload', () => ({ readSoundDuration: jest.fn() }))
jest.mock('../lib/clipOutput', () => ({ playSource: jest.fn() }))
jest.mock('./ClipPage', () => ({
  ClipPage: ({ onBridge }: { onBridge: (bridge: unknown) => void }) => {
    onBridge(mockBridge)
    return null
  }
}))

const music = { url: '/api/note-music/0b6e7a52-3c1f-4c47-9d0e-2f6a8b1c4d5e', title: 'Evidências', duration_ms: 30_000 }
const stopSound = jest.fn()
const clip = { base64: 'AQL/', mimeType: 'audio/webm', durationMs: 30_000 }
const press = (name: string) => fireEvent.press(screen.getByRole('button', { name }))

beforeEach(() => {
  jest.clearAllMocks()
  useNoteMusicPlayer.setState({ playing: null })
  jest.mocked(useScreenSeen).mockReturnValue(true)
  jest.mocked(playSource).mockImplementation((_source, onEnd) => () => {
    stopSound()
    onEnd(false)
  })
  jest.mocked(readSoundDuration).mockResolvedValue(200_000)
  jest.mocked(DocumentPicker.getDocumentAsync).mockResolvedValue({ canceled: false, assets: [{ uri: 'file:///a.mp3', name: 'a.mp3', mimeType: 'audio/mpeg', size: 1000 }] } as never)
  mockBridge.open.mockResolvedValue('Evidências - Dupla')
  mockBridge.cut.mockResolvedValue(clip)
})

describe('NoteMusicPlayer', () => {
  it('só toca no toque; tocar de novo para', async () => {
    await render(<NoteMusicPlayer music={music} />)
    expect(playSource).not.toHaveBeenCalled()
    await press('Tocar Evidências')
    expect(playSource).toHaveBeenCalledWith({ src: expect.stringContaining(music.url), startMs: 0, lengthMs: 30_000 }, expect.any(Function))
    await press('Parar Evidências')
    expect(stopSound).toHaveBeenCalledTimes(1)
  })

  it('fechar o perfil ou abrir outra tela por cima para a música', async () => {
    const view = await render(<NoteMusicPlayer music={music} />)
    await press('Tocar Evidências')
    jest.mocked(useScreenSeen).mockReturnValue(false)
    await view.rerender(<NoteMusicPlayer music={music} />)
    expect(stopSound).toHaveBeenCalledTimes(1)

    jest.mocked(useScreenSeen).mockReturnValue(true)
    await view.rerender(<NoteMusicPlayer music={music} />)
    await press('Tocar Evidências')
    await view.unmount()
    expect(stopSound).toHaveBeenCalledTimes(2)
  })

  it('endereço de fora não aparece', async () => {
    await render(<NoteMusicPlayer music={{ ...music, url: 'https://evil.example/a.mp3' }} />)
    expect(screen.queryByRole('button')).toBeNull()
  })
})

describe('NoteMusicRow', () => {
  const targetOf = (over: Partial<NoteMusicTarget> = {}): jest.Mocked<NoteMusicTarget> => ({ text: 'oi', save: jest.fn(async () => {}), remove: jest.fn(async () => {}), ...over }) as jest.Mocked<NoteMusicTarget>

  it('escolhe, ouve o trecho, muda o nome e salva só o trecho', async () => {
    const target = targetOf()
    const onSaved = jest.fn()
    await render(<NoteMusicRow target={target} onSaved={onSaved} />)
    await press('Adicionar música')
    await press('Escolher arquivo')
    expect(await screen.findByDisplayValue('Evidências - Dupla')).toBeOnTheScreen()
    expect(screen.getByText('0:00 de 3:20')).toBeOnTheScreen()

    await fireEvent(screen.getByLabelText('Começo do trecho'), 'accessibilityAction', { nativeEvent: { actionName: 'increment' } })
    await press('Ouvir trecho')
    expect(playSource).toHaveBeenCalledWith({ src: 'file:///a.mp3', startMs: 500, lengthMs: 30_000 }, expect.any(Function))

    await fireEvent.changeText(screen.getByLabelText('Nome da música'), 'Evidências')
    await fireEvent.changeText(screen.getByLabelText('Nota'), 'ouvindo')
    await press('Salvar')
    await waitFor(() => expect(onSaved).toHaveBeenCalledTimes(1))
    expect(mockBridge.cut).toHaveBeenCalledWith({ startMs: 500, lengthMs: 30_000 }, 200_000)
    expect(target.save).toHaveBeenCalledWith(clip, 'Evidências', 'ouvindo')
    expect(stopSound).toHaveBeenCalled()
    expect(screen.queryByText('Música na nota')).toBeNull()
  })

  it('erro ao salvar fica na folha, que continua aberta', async () => {
    const target = targetOf({ save: jest.fn().mockRejectedValue({ status: 507 }) })
    await render(<NoteMusicRow target={target} />)
    await press('Adicionar música')
    await press('Escolher arquivo')
    await screen.findByDisplayValue('Evidências - Dupla')
    await press('Salvar')
    expect(await screen.findByText(/sem espaço/)).toBeOnTheScreen()
  })

  it('arquivo recusado diz por quê; desistir do seletor não muda nada', async () => {
    await render(<NoteMusicRow target={targetOf()} />)
    await press('Adicionar música')
    jest.mocked(DocumentPicker.getDocumentAsync).mockResolvedValueOnce({ canceled: true, assets: null } as never)
    await press('Escolher arquivo')
    expect(mockBridge.open).not.toHaveBeenCalled()
    jest.mocked(readSoundDuration).mockResolvedValue(0)
    await press('Escolher arquivo')
    expect(await screen.findByText(/Não deu para abrir/)).toBeOnTheScreen()
  })

  it('tirar chama o alvo', async () => {
    const target = targetOf()
    await render(<NoteMusicRow music={music} target={target} />)
    expect(screen.getByRole('button', { name: 'Trocar música' })).toBeOnTheScreen()
    await act(async () => press('Tirar a música'))
    expect(target.remove).toHaveBeenCalledTimes(1)
  })
})
