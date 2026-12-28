import * as ImagePicker from 'expo-image-picker'
import { showToast } from '../../../shared/store/toastStore'
import { applyServerTag, clearServerTag, updateServerProfile, uploadServerProfileImage } from '../api/serverProfile'
import { chooseMyTag, pickAndUpload, savePatch } from './draftRequests'
import { prepareArt } from './prepareArt'

jest.mock('expo-image-picker', () => ({ launchImageLibraryAsync: jest.fn() }))
jest.mock('../../../shared/store/toastStore', () => ({ showToast: jest.fn() }))
jest.mock('./prepareArt', () => ({ prepareArt: jest.fn((image) => Promise.resolve({ file: image })) }))
jest.mock('../api/serverProfile', () => ({ applyServerTag: jest.fn(), clearServerTag: jest.fn(), updateServerProfile: jest.fn(), uploadServerProfileImage: jest.fn() }))

const pick = (asset?: object) => jest.mocked(ImagePicker.launchImageLibraryAsync).mockResolvedValue((asset ? { canceled: false, assets: [asset] } : { canceled: true, assets: null }) as never)

beforeEach(() => jest.clearAllMocks())

describe('pickAndUpload', () => {
  it('desistir não envia nem avisa', async () => {
    pick()
    expect(await pickAndUpload('s1', 'banner')).toBeNull()
    expect(showToast).not.toHaveBeenCalled()
  })

  it('arquivo que não serve avisa sem enviar', async () => {
    pick({ uri: 'f', mimeType: 'application/pdf', fileSize: 10 })
    jest.mocked(prepareArt).mockResolvedValueOnce({ problem: 'Escolha uma imagem PNG, JPEG ou WEBP.' })
    expect(await pickAndUpload('s1', 'banner')).toBeNull()
    expect(showToast).toHaveBeenCalledWith(expect.any(String), 'error')
    expect(uploadServerProfileImage).not.toHaveBeenCalled()
  })

  it('GIF do banner: sem recorte nem compressão, com o quadro parado junto', async () => {
    pick({ uri: 'f.gif', fileName: 'f.gif', mimeType: 'image/gif', fileSize: 10, width: 4, height: 3 })
    const file = { uri: 'f.gif', name: 'f.gif', mimeType: 'image/gif' }
    const still = { uri: 's.jpg', name: 's.jpg', mimeType: 'image/jpeg' }
    jest.mocked(prepareArt).mockResolvedValueOnce({ file, still })
    jest.mocked(uploadServerProfileImage).mockResolvedValueOnce({ url: '/img', animated: true })
    expect(await pickAndUpload('s1', 'banner')).toEqual({ url: '/img', animated: true })
    expect(ImagePicker.launchImageLibraryAsync).toHaveBeenCalledWith(expect.objectContaining({ allowsEditing: false, quality: 1 }))
    expect(uploadServerProfileImage).toHaveBeenCalledWith('s1', file, still)
  })

  it('devolve o endereço da imagem; falha no envio avisa', async () => {
    pick({ uri: 'f' })
    jest.mocked(uploadServerProfileImage).mockResolvedValueOnce({ url: '/img' } as never).mockRejectedValueOnce(new Error('x'))
    expect(await pickAndUpload('s1', 'still')).toEqual({ url: '/img' })
    expect(await pickAndUpload('s1', 'still')).toBeNull()
    expect(showToast).toHaveBeenCalledTimes(1)
  })
})

it('savePatch: falha vira aviso e null', async () => {
  jest.mocked(updateServerProfile).mockRejectedValue(new Error('x'))
  expect(await savePatch('s1', {})).toBeNull()
  expect(showToast).toHaveBeenCalled()
})

it('chooseMyTag: usa a do servidor ou deixa de usar', async () => {
  const tag = { server_id: 's1', name: 'ABC', badge: '', color: '' }
  jest.mocked(applyServerTag).mockResolvedValue({ tag } as never)
  expect(await chooseMyTag('s1')).toEqual(tag)
  expect(await chooseMyTag(null)).toBeNull()
  expect(clearServerTag).toHaveBeenCalled()
})
