import { launchImageLibraryAsync } from 'expo-image-picker'
import { squareImage } from '../../serverprofile/lib/artImage'
import { pickRoleIcon } from './pickRoleIcon'

jest.mock('expo-image-picker', () => ({ launchImageLibraryAsync: jest.fn() }))
jest.mock('../../serverprofile/lib/artImage', () => ({ squareImage: jest.fn() }))

const picked = (mimeType?: string) => jest.mocked(launchImageLibraryAsync).mockResolvedValue({ canceled: false, assets: [{ uri: 'file:///a', width: 9, height: 9, mimeType }] } as never)

describe('pickRoleIcon', () => {
  it('desistiu: nada', async () => {
    jest.mocked(launchImageLibraryAsync).mockResolvedValue({ canceled: true, assets: null })
    expect(await pickRoleIcon()).toBeNull()
  })

  it('imagem comum: quadrada e no tamanho do ícone', async () => {
    const file = { uri: 'file:///b.png', name: 'b.png', mimeType: 'image/png', size: 10 }
    jest.mocked(squareImage).mockResolvedValue(file)
    picked('image/png')
    expect(await pickRoleIcon()).toEqual({ file })
    expect(squareImage).toHaveBeenCalledWith('file:///a', 64)
  })

  it('GIF e imagem que não abre: o motivo', async () => {
    const error = 'Use uma imagem PNG, JPEG ou WebP.'
    picked('image/gif')
    expect(await pickRoleIcon()).toEqual({ error })
    jest.mocked(squareImage).mockRejectedValue(new Error('x'))
    picked()
    expect(await pickRoleIcon()).toEqual({ error })
  })
})
