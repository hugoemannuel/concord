import * as ImagePicker from 'expo-image-picker'
import { MAX_BANNER_BYTES, uploadEventBanner } from '../api/events'
import { bannerImageError, pickEventBanner } from './pickEventBanner'

jest.mock('expo-image-picker', () => ({ launchImageLibraryAsync: jest.fn() }))
jest.mock('../api/events', () => ({ MAX_BANNER_BYTES: 100, uploadEventBanner: jest.fn() }))

const pick = (asset?: object) => jest.mocked(ImagePicker.launchImageLibraryAsync).mockResolvedValue((asset ? { canceled: false, assets: [asset] } : { canceled: true, assets: null }) as never)

describe('bannerImageError', () => {
  it('recusa GIF e arquivo grande', () => {
    expect(bannerImageError({ mimeType: 'image/gif' })).toMatch(/PNG/)
    expect(bannerImageError({ mimeType: 'image/png', size: MAX_BANNER_BYTES + 1 })).toMatch(/^Arquivo muito grande: essa imagem/)
    expect(bannerImageError({ mimeType: 'image/png' })).toBeNull()
  })
})

describe('pickEventBanner', () => {
  beforeEach(() => jest.clearAllMocks())

  it('desistir não faz nada; imagem ruim não é enviada', async () => {
    pick()
    expect(await pickEventBanner('s1')).toBeNull()
    pick({ uri: 'f', mimeType: 'image/gif' })
    expect(await pickEventBanner('s1')).toMatchObject({ ok: false })
    expect(uploadEventBanner).not.toHaveBeenCalled()
  })

  it('envia e devolve o banner; falha vira texto', async () => {
    pick({ uri: 'f' })
    jest.mocked(uploadEventBanner).mockResolvedValueOnce('b1').mockRejectedValueOnce(new Error('x'))
    expect(await pickEventBanner('s1')).toEqual({ ok: true, uri: 'f', bannerId: 'b1' })
    expect(uploadEventBanner).toHaveBeenCalledWith('s1', { uri: 'f', name: 'banner.jpg', mimeType: 'image/jpeg' })
    expect(await pickEventBanner('s1')).toEqual({ ok: false, error: expect.any(String) })
  })
})
