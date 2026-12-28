import * as ImagePicker from 'expo-image-picker'
import { useCropStore } from '../store/cropStore'
import { pickProfileImage } from './pickProfileImage'

jest.mock('expo-image-picker', () => ({ launchImageLibraryAsync: jest.fn() }))

const launch = jest.mocked(ImagePicker.launchImageLibraryAsync)
const chosen = (asset: object) => launch.mockResolvedValueOnce({ canceled: false, assets: [asset] } as never)
const settle = () => new Promise((resolve) => setImmediate(resolve))

describe('pickProfileImage', () => {
  beforeEach(() => useCropStore.getState().finish(null))

  it('GIF não passa pela edição do sistema, que tiraria a animação', async () => {
    chosen({ uri: 'file:///a.gif', fileName: 'a.gif', mimeType: 'image/gif', fileSize: 10 })
    const picked = pickProfileImage('avatar')
    await settle()
    expect(launch).toHaveBeenCalledWith(expect.objectContaining({ allowsEditing: false }))
    expect(useCropStore.getState().request).toEqual({ kind: 'avatar', file: { uri: 'file:///a.gif', name: 'a.gif', mimeType: 'image/gif' } })
    const cropped = { uri: 'file:///r.gif', name: 'r.gif', mimeType: 'image/gif' }
    useCropStore.getState().finish(cropped)
    expect(await picked).toEqual({ file: cropped })
  })

  it('desistir na galeria ou no recorte não faz nada', async () => {
    launch.mockResolvedValueOnce({ canceled: true, assets: null } as never)
    expect(await pickProfileImage('banner')).toBeNull()
    chosen({ uri: 'file:///a.png', mimeType: 'image/png' })
    const picked = pickProfileImage('banner')
    await settle()
    useCropStore.getState().finish(null)
    expect(await picked).toBeNull()
  })

  it('erro do seletor vira aviso, não some', async () => {
    launch.mockRejectedValueOnce(new Error('No Activity found'))
    expect(await pickProfileImage('avatar')).toEqual({ error: 'Não foi possível abrir essa imagem.' })
  })

  it('foto grande passa (o recorte a deixa pequena); GIF grande não', async () => {
    chosen({ uri: 'file:///a.jpg', mimeType: 'image/jpeg', fileSize: 30 * 1024 * 1024 })
    const picked = pickProfileImage('avatar')
    await settle()
    expect(useCropStore.getState().request).not.toBeNull()
    useCropStore.getState().finish(null)
    await picked
    chosen({ uri: 'file:///a.gif', mimeType: 'image/gif', fileSize: 30 * 1024 * 1024 })
    expect(await pickProfileImage('avatar')).toEqual({ error: expect.stringContaining('esse GIF') })
  })
})
