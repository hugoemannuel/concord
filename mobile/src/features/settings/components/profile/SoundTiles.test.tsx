import { fireEvent, render, screen, waitFor } from '@testing-library/react-native'
import * as DocumentPicker from 'expo-document-picker'
import { useAuthStore, type User } from '../../../auth/store/authStore'
import { playSound } from '../../../call/lib/sounds/soundPlayer'
import { readSoundDuration } from '../../../expressions/lib/soundUpload'
import { deleteProfileSound, uploadProfileSound } from '../../../profile/api/profileSound'
import { clipPlayer } from '../../../soundboard/lib/soundboardPlayer'
import { SoundTiles } from './SoundTiles'

jest.mock('expo-secure-store')
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }))
jest.mock('expo-document-picker', () => ({ getDocumentAsync: jest.fn() }))
jest.mock('../../../expressions/lib/soundUpload', () => ({ readSoundDuration: jest.fn() }))
jest.mock('../../../call/lib/sounds/soundPlayer', () => ({ playSound: jest.fn() }))
jest.mock('../../../soundboard/lib/soundboardPlayer', () => ({ clipPlayer: { play: jest.fn(), stopAll: jest.fn() } }))
jest.mock('../../../profile/api/profileSound', () => ({ uploadProfileSound: jest.fn(), deleteProfileSound: jest.fn() }))

const URL = '/api/entrance-sounds/0f8fad5b-d9cb-469f-a165-70867728950e'
const me: User = { id: 'u1', username: 'ana', display_name: 'Ana', email: 'a@x.co' }
const file = (over = {}) => ({ canceled: false, assets: [{ uri: 'file:///oi.mp3', name: 'oi.mp3', mimeType: 'audio/mpeg', size: 1000, ...over }] }) as never

function Tiles() {
  return <SoundTiles user={useAuthStore((s) => s.user)!} />
}
const open = async (label = 'Mudar o som de entrada') => {
  await render(<Tiles />)
  await fireEvent.press(screen.getByRole('button', { name: label }))
}
const press = (name: string) => fireEvent.press(screen.getByRole('button', { name }))

describe('sons do perfil', () => {
  beforeEach(() => {
    jest.clearAllMocks()
    useAuthStore.setState({ user: me })
    jest.mocked(readSoundDuration).mockResolvedValue(1_200)
  })

  it('escolher um áudio já salva, e o bloco passa a dizer "Som personalizado"', async () => {
    jest.mocked(DocumentPicker.getDocumentAsync).mockResolvedValue(file())
    jest.mocked(uploadProfileSound).mockResolvedValue({ ...me, entrance_sound_url: URL })
    await open()
    expect(screen.getByText('Usando o som padrão.')).toBeOnTheScreen()
    await press('Escolher som')
    await waitFor(() => expect(screen.getByText('Usando o seu som.')).toBeOnTheScreen())
    expect(uploadProfileSound).toHaveBeenCalledWith('entrance', { uri: 'file:///oi.mp3', name: 'oi.mp3', mimeType: 'audio/mpeg' }, 1_200)
    expect(screen.getByText('Som personalizado', { includeHiddenElements: true })).toBeTruthy()
  })

  it('áudio longo demais: diz a regra e não envia', async () => {
    jest.mocked(DocumentPicker.getDocumentAsync).mockResolvedValue(file())
    jest.mocked(readSoundDuration).mockResolvedValue(9_000)
    await open('Mudar o som da live')
    await press('Escolher som')
    expect(await screen.findByText('O som da live precisa ter entre 0,1 s e 5 s.')).toBeOnTheScreen()
    expect(uploadProfileSound).not.toHaveBeenCalled()
  })

  it('"Ouvir" toca o meu som ou, sem ele, o padrão', async () => {
    await open()
    await press('Ouvir')
    expect(playSound).toHaveBeenCalledWith('userJoin')
    await screen.unmount()
    useAuthStore.setState({ user: { ...me, entrance_sound_url: URL } })
    await open()
    await press('Ouvir')
    expect(jest.mocked(clipPlayer.play).mock.calls[0][0]).toMatch(new RegExp(`${URL}$`))
  })

  it('"Usar o som padrão" tira o meu', async () => {
    useAuthStore.setState({ user: { ...me, entrance_sound_url: URL } })
    jest.mocked(deleteProfileSound).mockResolvedValue({ ...me, entrance_sound_url: null })
    await open()
    await press('Usar o som padrão')
    await waitFor(() => expect(screen.getByText('Usando o som padrão.')).toBeOnTheScreen())
  })
})
