import { act, fireEvent, render, screen } from '@testing-library/react-native'
import * as DocumentPicker from 'expo-document-picker'
import { useAuthStore } from '../../auth/store/authStore'
import { Perm } from '../../servers/lib/permissions'
import { fetchServerSounds, updateServerSound, uploadServerSound } from '../api/expressions'
import { ExpressionManager } from './ExpressionManager'

jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }))
jest.mock('expo-document-picker', () => ({ getDocumentAsync: jest.fn() }))
const mockPlayer = { duration: 2, remove: jest.fn(), play: jest.fn(), addListener: () => ({ remove: jest.fn() }) }
jest.mock('expo-audio', () => ({ createAudioPlayer: () => mockPlayer }))
jest.mock('../api/expressions', () => ({ fetchServerSounds: jest.fn(), uploadServerSound: jest.fn(), updateServerSound: jest.fn(), deleteServerSound: jest.fn() }))

const sound = { id: 'a1', server_id: 's1', uploader_id: 'ana', uploader_name: 'Ana', name: 'Corneta', emoji: null, duration_ms: 1500 }
const pick = (size: number) => jest.mocked(DocumentPicker.getDocumentAsync).mockResolvedValue({ canceled: false, assets: [{ uri: 'file://risada.mp3', name: 'risada.mp3', mimeType: 'audio/mpeg', size, lastModified: 0 }] } as never)

beforeEach(() => {
  jest.clearAllMocks()
  mockPlayer.duration = 2
  useAuthStore.setState({ user: { id: 'ana' } as never })
  jest.mocked(fetchServerSounds).mockResolvedValue([sound])
})

async function open() {
  await render(<ExpressionManager kind="sound" serverId="s1" perms={Perm.ADD_SOUNDS} />)
  await act(async () => {})
}

describe('sons do servidor', () => {
  it('envia um som do aparelho, com o nome sugerido e a duração lida', async () => {
    pick(1000)
    jest.mocked(uploadServerSound).mockResolvedValue({ ...sound, id: 'a2', name: 'risada' })
    await open()
    expect(screen.getByText('1,5 s · Enviado por Ana')).toBeOnTheScreen()
    await fireEvent.press(screen.getByRole('button', { name: 'Adicionar som' }))
    await fireEvent.press(screen.getByRole('button', { name: 'Escolher arquivo' }))
    await act(async () => {})
    await fireEvent.press(screen.getByRole('button', { name: 'Salvar na mesa' }))
    await act(async () => {})
    expect(uploadServerSound).toHaveBeenCalledWith('s1', expect.objectContaining({ uri: 'file://risada.mp3' }), expect.objectContaining({ name: 'risada', duration_ms: 2000 }))
    expect(screen.getByText('2 de 50 sons')).toBeOnTheScreen()
  })

  it('áudio longo demais não entra', async () => {
    pick(1000)
    mockPlayer.duration = 40
    await open()
    await fireEvent.press(screen.getByRole('button', { name: 'Adicionar som' }))
    await fireEvent.press(screen.getByRole('button', { name: 'Escolher arquivo' }))
    await act(async () => {})
    expect(screen.getByText(/entre 0,1s e 15s/)).toBeOnTheScreen()
    expect(screen.getByRole('button', { name: 'Salvar na mesa' })).toBeDisabled()
  })

  it('edita nome e emoji', async () => {
    jest.mocked(updateServerSound).mockResolvedValue({ ...sound, name: 'Buzina' })
    await open()
    await fireEvent.press(screen.getByRole('button', { name: 'Editar som' }))
    await fireEvent.changeText(screen.getByLabelText('Nome'), 'Buzina')
    await fireEvent.changeText(screen.getByLabelText('Emoji'), 'x')
    await fireEvent.press(screen.getByRole('button', { name: 'Salvar' }))
    await act(async () => {})
    expect(updateServerSound).toHaveBeenCalledWith('s1', 'a1', { name: 'Buzina', emoji: 'x' })
    expect(screen.getByText('Buzina')).toBeOnTheScreen()
  })
})
