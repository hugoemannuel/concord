import { launchImageLibraryAsync } from 'expo-image-picker'
import { useCropStore } from '../../profile/store/cropStore'
import { pickRoleIcon } from './pickRoleIcon'

jest.mock('expo-image-picker', () => ({ launchImageLibraryAsync: jest.fn() }))

const picked = (mimeType?: string) => jest.mocked(launchImageLibraryAsync).mockResolvedValue({ canceled: false, assets: [{ uri: 'file:///a', width: 9, height: 9, mimeType }] } as never)
const settle = () => new Promise((resolve) => setImmediate(resolve))
const cropped = { uri: 'file:///r.webp', name: 'r.webp', mimeType: 'image/webp' }

describe('pickRoleIcon', () => {
  beforeEach(() => useCropStore.getState().finish(null))

  it('desistiu na galeria ou no recorte: nada', async () => {
    jest.mocked(launchImageLibraryAsync).mockResolvedValue({ canceled: true, assets: null })
    expect(await pickRoleIcon()).toBeNull()
    picked('image/png')
    const icon = pickRoleIcon()
    await settle()
    useCropStore.getState().finish(null)
    expect(await icon).toBeNull()
  })

  it('imagem comum passa pelo recorte do app, no tamanho do ícone', async () => {
    picked('image/png')
    const icon = pickRoleIcon()
    await settle()
    expect(launchImageLibraryAsync).toHaveBeenCalledWith(expect.objectContaining({ allowsEditing: false }))
    expect(useCropStore.getState().request).toEqual({ kind: 'roleIcon', file: { uri: 'file:///a', name: 'icone', mimeType: 'image/png' } })
    useCropStore.getState().finish(cropped)
    expect(await icon).toEqual({ file: cropped })
  })

  it('GIF: o motivo, sem abrir o recorte', async () => {
    picked('image/gif')
    expect(await pickRoleIcon()).toEqual({ error: 'Use uma imagem PNG, JPEG ou WebP.' })
    expect(useCropStore.getState().request).toBeNull()
  })
})
