import * as Clipboard from 'expo-clipboard'
import { hasCopiedImage, pasteImage } from './pasteImage'

jest.mock('expo-clipboard', () => ({ hasImageAsync: jest.fn(), getImageAsync: jest.fn() }))
jest.mock('./deviceFile', () => ({ pastedImageFile: (data: string, width: number, height: number) => ({ name: 'imagem.png', data, width, height }) }))

describe('colar imagem', () => {
  it('imagem copiada: vira anexo; sem imagem (ou sem acesso), nada', async () => {
    jest.mocked(Clipboard.hasImageAsync).mockRejectedValueOnce(new Error('negado'))
    expect(await hasCopiedImage()).toBe(false)
    jest.mocked(Clipboard.getImageAsync).mockResolvedValueOnce({ data: 'data:image/png;base64,QUJD', size: { width: 40, height: 30 } })
    expect(await pasteImage()).toEqual([{ name: 'imagem.png', data: 'data:image/png;base64,QUJD', width: 40, height: 30 }])
    jest.mocked(Clipboard.getImageAsync).mockResolvedValueOnce(null)
    expect(await pasteImage()).toEqual([])
  })
})
