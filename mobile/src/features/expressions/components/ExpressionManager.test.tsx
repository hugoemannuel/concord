import { fireEvent, render, screen, waitFor } from '@testing-library/react-native'
import * as ImagePicker from 'expo-image-picker'
import { useAuthStore } from '../../auth/store/authStore'
import { useToastStore } from '../../../shared/store/toastStore'
import { deleteServerEmoji, fetchServerEmojis, updateServerEmoji, uploadServerEmoji, uploadServerSticker } from '../api/expressions'
import { fetchServerStickers } from '../../chat/api/stickers'
import { Perm } from '../../servers/lib/permissions'
import { ExpressionManager } from './ExpressionManager'

jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }))
jest.mock('../../appearance/lib/themeImageFile', () => ({ shrinkImage: jest.fn().mockResolvedValue({ uri: 'menor', name: 'menor.webp', mimeType: 'image/webp' }) }))
jest.mock('expo-image-picker', () => ({ launchImageLibraryAsync: jest.fn() }))
jest.mock('../../chat/store/mediaToken', () => ({ ensureMediaToken: jest.fn().mockResolvedValue('tk') }))
jest.mock('../../chat/api/stickers', () => ({ fetchServerStickers: jest.fn() }))
jest.mock('../api/expressions', () => ({
  fetchServerEmojis: jest.fn(),
  uploadServerEmoji: jest.fn(),
  updateServerEmoji: jest.fn(),
  deleteServerEmoji: jest.fn().mockResolvedValue(undefined),
  uploadServerSticker: jest.fn(),
  updateServerSticker: jest.fn(),
  deleteServerSticker: jest.fn()
}))

const gato = { id: 'e1', uploader_id: 'ana', name: 'gato' }
const festa = { id: 'e2', uploader_id: 'bia', name: 'festa' }

beforeEach(() => {
  jest.clearAllMocks()
  useToastStore.setState({ current: null })
  useAuthStore.setState({ user: { id: 'ana' } as never })
  jest.mocked(fetchServerEmojis).mockResolvedValue([gato, festa] as never)
})

describe('ExpressionManager', () => {
  it('quem só adiciona: edita o próprio e não o dos outros', async () => {
    await render(<ExpressionManager kind="emoji" serverId="s1" perms={Perm.ADD_EMOJIS} />)
    expect(await screen.findByText(':gato:')).toBeOnTheScreen()
    expect(screen.getByText('2 de 250 emojis')).toBeOnTheScreen()
    expect(screen.getAllByRole('button', { name: 'Editar emoji' })).toHaveLength(1)
  })

  it('servidor cheio: mostra aos poucos, com "Ver mais"', async () => {
    const many = Array.from({ length: 60 }, (_, i) => ({ id: `x${i}`, uploader_id: 'bia', name: `x${i}` }))
    jest.mocked(fetchServerEmojis).mockResolvedValue(many as never)
    await render(<ExpressionManager kind="emoji" serverId="s1" perms={0} />)
    expect(await screen.findByText(':x0:')).toBeOnTheScreen()
    expect(screen.queryByText(':x59:')).toBeNull()
    await fireEvent.press(screen.getByRole('button', { name: 'Ver mais (10)' }))
    expect(screen.getByText(':x59:')).toBeOnTheScreen()
  })

  it('renomear e apagar', async () => {
    jest.mocked(updateServerEmoji).mockResolvedValue({ ...gato, name: 'gata' } as never)
    await render(<ExpressionManager kind="emoji" serverId="s1" perms={Perm.MANAGE_EXPRESSIONS} />)
    await fireEvent.press((await screen.findAllByRole('button', { name: 'Editar emoji' }))[0]!)
    await fireEvent.changeText(screen.getByLabelText('Nome'), 'gata')
    await fireEvent.press(screen.getByRole('button', { name: 'Salvar' }))
    expect(await screen.findByText(':gata:')).toBeOnTheScreen()
    expect(updateServerEmoji).toHaveBeenCalledWith('s1', 'e1', 'gata')
    await fireEvent.press(screen.getAllByRole('button', { name: 'Apagar emoji' })[1]!)
    expect(screen.getByText('O emoji :festa: será apagado deste servidor. Esta ação não pode ser desfeita.')).toBeOnTheScreen()
    await fireEvent.press(screen.getAllByRole('button', { name: 'Apagar emoji' }).at(-1)!)
    await waitFor(() => expect(deleteServerEmoji).toHaveBeenCalledWith('s1', 'e2'))
    await waitFor(() => expect(screen.queryByText(':festa:')).toBeNull())
  })

  it('enviar emoji: escolhe a imagem, sugere o nome e envia', async () => {
    jest.mocked(ImagePicker.launchImageLibraryAsync).mockResolvedValue({ canceled: false, assets: [{ uri: 'file://Gato Feliz.png', fileName: 'Gato Feliz.png', mimeType: 'image/png', fileSize: 1000 }] } as never)
    jest.mocked(uploadServerEmoji).mockResolvedValue({ id: 'e3', uploader_id: 'ana', name: 'gato_feliz' } as never)
    await render(<ExpressionManager kind="emoji" serverId="s1" perms={Perm.ADD_EMOJIS} />)
    await fireEvent.press(await screen.findByRole('button', { name: 'Adicionar emoji' }))
    await fireEvent.press(screen.getByRole('button', { name: 'Escolher imagem' }))
    await waitFor(() => expect(screen.getByLabelText('Nome').props.value).toBe('gato_feliz'))
    await fireEvent.press(screen.getByRole('button', { name: 'Enviar' }))
    expect(await screen.findByText(':gato_feliz:')).toBeOnTheScreen()
    expect(uploadServerEmoji).toHaveBeenCalledWith('s1', 'gato_feliz', expect.objectContaining({ uri: 'file://Gato Feliz.png', mimeType: 'image/png' }))
  })

  it('arquivo recusado mostra o motivo', async () => {
    jest.mocked(ImagePicker.launchImageLibraryAsync).mockResolvedValue({ canceled: false, assets: [{ uri: 'u', fileName: 'a.bmp', mimeType: 'image/bmp' }] } as never)
    await render(<ExpressionManager kind="emoji" serverId="s1" perms={Perm.ADD_EMOJIS} />)
    await fireEvent.press(await screen.findByRole('button', { name: 'Adicionar emoji' }))
    await fireEvent.press(screen.getByRole('button', { name: 'Escolher imagem' }))
    expect(await screen.findByText('Só imagens PNG, JPEG, WEBP, AVIF ou GIF.')).toBeOnTheScreen()
  })

  it('figurinhas: sem permissão não tem botão; vazio avisa', async () => {
    jest.mocked(fetchServerStickers).mockResolvedValue([])
    await render(<ExpressionManager kind="sticker" serverId="s1" perms={0} />)
    expect(await screen.findByText('Este servidor ainda não tem figurinhas.')).toBeOnTheScreen()
    expect(screen.queryByRole('button', { name: 'Adicionar figurinha' })).toBeNull()
  })

  it('enviar figurinha avisa o sucesso', async () => {
    jest.mocked(fetchServerStickers).mockResolvedValue([])
    jest.mocked(ImagePicker.launchImageLibraryAsync).mockResolvedValue({ canceled: false, assets: [{ uri: 'u', fileName: 'risada.gif', mimeType: 'image/gif', fileSize: 1000 }] } as never)
    jest.mocked(uploadServerSticker).mockResolvedValue({ id: 'f1', uploader_id: 'ana', name: 'risada' } as never)
    await render(<ExpressionManager kind="sticker" serverId="s1" perms={Perm.ADD_STICKERS} />)
    await fireEvent.press(await screen.findByRole('button', { name: 'Adicionar figurinha' }))
    await fireEvent.press(screen.getByRole('button', { name: 'Escolher imagem' }))
    await waitFor(() => expect(screen.getByLabelText('Nome da figurinha').props.value).toBe('risada'))
    await fireEvent.press(screen.getByRole('button', { name: 'Enviar' }))
    await waitFor(() => expect(useToastStore.getState().current?.text).toBe('Figurinha adicionada com sucesso!'))
  })

  it('figurinha em JPG vai reduzida, com o nome do arquivo escolhido', async () => {
    jest.mocked(fetchServerStickers).mockResolvedValue([])
    jest.mocked(ImagePicker.launchImageLibraryAsync).mockResolvedValue({ canceled: false, assets: [{ uri: 'u', fileName: 'praia.jpg', mimeType: 'image/jpeg', fileSize: 5_000_000 }] } as never)
    jest.mocked(uploadServerSticker).mockResolvedValue({ id: 'f1', uploader_id: 'ana', name: 'praia' } as never)
    await render(<ExpressionManager kind="sticker" serverId="s1" perms={Perm.ADD_STICKERS} />)
    await fireEvent.press(await screen.findByRole('button', { name: 'Adicionar figurinha' }))
    await fireEvent.press(screen.getByRole('button', { name: 'Escolher imagem' }))
    await waitFor(() => expect(screen.getByLabelText('Nome da figurinha').props.value).toBe('praia'))
    await fireEvent.press(screen.getByRole('button', { name: 'Enviar' }))
    await waitFor(() => expect(uploadServerSticker).toHaveBeenCalledWith('s1', 'praia', expect.objectContaining({ uri: 'menor' })))
  })

  it('falha ao carregar: tentar de novo', async () => {
    jest.mocked(fetchServerEmojis).mockRejectedValueOnce(new Error('x'))
    await render(<ExpressionManager kind="emoji" serverId="s1" perms={0} />)
    await fireEvent.press(await screen.findByRole('button', { name: 'Tentar de novo' }))
    expect(await screen.findByText(':gato:')).toBeOnTheScreen()
  })
})
