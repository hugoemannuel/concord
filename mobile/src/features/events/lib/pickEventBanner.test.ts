import * as ImagePicker from 'expo-image-picker'
import { useCropStore } from '../../profile/store/cropStore'
import { uploadEventBanner } from '../api/events'
import { pickEventBanner } from './pickEventBanner'

jest.mock('expo-image-picker', () => ({ launchImageLibraryAsync: jest.fn() }))
jest.mock('../api/events', () => ({ uploadEventBanner: jest.fn() }))

const launch = jest.mocked(ImagePicker.launchImageLibraryAsync)
const pick = (asset?: object) => launch.mockResolvedValue((asset ? { canceled: false, assets: [asset] } : { canceled: true, assets: null }) as never)
const settle = () => new Promise((resolve) => setImmediate(resolve))
const cropped = { uri: 'file:///r.webp', name: 'r.webp', mimeType: 'image/webp' }

describe('pickEventBanner', () => {
  beforeEach(() => {
    jest.clearAllMocks()
    useCropStore.getState().finish(null)
  })

  it('desistir na galeria não faz nada; GIF não é enviado nem recortado', async () => {
    pick()
    expect(await pickEventBanner('s1')).toBeNull()
    pick({ uri: 'f', mimeType: 'image/gif' })
    expect(await pickEventBanner('s1')).toEqual({ ok: false, error: 'Use uma imagem PNG, JPEG ou WEBP.' })
    expect(useCropStore.getState().request).toBeNull()
    expect(uploadEventBanner).not.toHaveBeenCalled()
  })

  it('recorta em 16:9 no app, envia o recorte e devolve o banner; falha vira texto', async () => {
    pick({ uri: 'f' })
    jest.mocked(uploadEventBanner).mockResolvedValueOnce('b1').mockRejectedValueOnce(new Error('x'))
    const first = pickEventBanner('s1')
    await settle()
    expect(launch).toHaveBeenCalledWith(expect.objectContaining({ allowsEditing: false }))
    expect(useCropStore.getState().request).toEqual({ kind: 'event', file: { uri: 'f', name: 'banner.jpg', mimeType: 'image/jpeg' } })
    useCropStore.getState().finish(cropped)
    expect(await first).toEqual({ ok: true, uri: cropped.uri, bannerId: 'b1' })
    expect(uploadEventBanner).toHaveBeenCalledWith('s1', cropped)
    const second = pickEventBanner('s1')
    await settle()
    useCropStore.getState().finish(cropped)
    expect(await second).toEqual({ ok: false, error: expect.any(String) })
  })

  it('desistir do recorte não envia', async () => {
    pick({ uri: 'f' })
    const picked = pickEventBanner('s1')
    await settle()
    useCropStore.getState().finish(null)
    expect(await picked).toBeNull()
    expect(uploadEventBanner).not.toHaveBeenCalled()
  })
})
