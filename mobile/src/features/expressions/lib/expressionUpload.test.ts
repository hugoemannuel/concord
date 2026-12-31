import { ApiError } from '../../../shared/api/client'
import { shrinkImage } from '../../appearance/lib/themeImageFile'
import { emojiFileError, emojiNameError, emojiNameFromFile, ERROR_FORMAT, ERROR_GENERIC, ERROR_TOO_LARGE, prepareSticker, stickerFileError, stickerFormError, stickerNameFromFile, uploadErrorMessage } from './expressionUpload'

jest.mock('../../appearance/lib/themeImageFile', () => ({ shrinkImage: jest.fn() }))

const img = (mimeType: string, size?: number) => ({ uri: 'u', name: 'n', mimeType, size })

describe('expressionUpload', () => {
  it('emoji: formato, tamanho e nome', () => {
    expect(emojiFileError(img('image/png', 1000))).toBeNull()
    expect(emojiFileError(img('image/bmp'))).toBe(ERROR_FORMAT)
    expect(emojiFileError(img('image/gif', 300 * 1024))).toBe(ERROR_TOO_LARGE)
    expect(emojiNameError('ok_1')).toBeNull()
    expect(emojiNameError('a')).not.toBeNull()
    expect(emojiNameFromFile('Gato Feliz!.png')).toBe('gato_feliz')
  })

  it('figurinha: arquivo e formulário', () => {
    expect(stickerFileError(img('image/webp'))).toBeNull()
    expect(stickerFileError(img('image/bmp'))).toBe('Apenas imagens PNG, JPG, WebP ou GIF são suportadas.')
    expect(stickerFileError(img('image/jpeg', 5 * 1024 * 1024))).toBeNull()
    expect(stickerFileError(img('image/jpeg', 21 * 1024 * 1024))).toBe('A foto é grande demais (máx. 20 MB).')
    expect(stickerFileError(img('image/png', 2 * 1024 * 1024))).toBe('A imagem deve ter no máximo 1 MB.')
    expect(stickerFormError(null, 'x')).toBe('Selecione uma imagem para a figurinha.')
    expect(stickerFormError(img('image/png'), '  ')).toBe('Dê um nome para a figurinha.')
    expect(stickerFormError(img('image/png'), 'x'.repeat(33))).toBe('O nome pode ter no máximo 32 caracteres.')
    expect(stickerFormError(img('image/png'), 'oi')).toBeNull()
    expect(stickerNameFromFile('risada.gif')).toBe('risada')
  })

  it('figurinha: só a foto JPG é redesenhada, menor (sem os dados da câmera)', async () => {
    const small = { uri: 'file:///menor.webp', name: 'menor.webp', mimeType: 'image/webp' }
    jest.mocked(shrinkImage).mockResolvedValueOnce(small).mockRejectedValueOnce(new Error('x'))
    expect(await prepareSticker(img('image/jpeg', 5 * 1024 * 1024))).toEqual({ file: small })
    expect(shrinkImage).toHaveBeenCalledWith('u', 512, 512)
    expect(await prepareSticker(img('image/jpeg'))).toEqual({ error: 'Não foi possível ler a imagem.' })
    const gif = img('image/gif')
    expect(await prepareSticker(gif)).toEqual({ file: gif })
    expect(shrinkImage).toHaveBeenCalledTimes(2)
  })

  it('erro do envio: só texto aprovado', () => {
    expect(uploadErrorMessage(new ApiError(409, 'Já existe um emoji com esse nome neste servidor.'))).toBe('Já existe um emoji com esse nome neste servidor.')
    expect(uploadErrorMessage(new ApiError(413, 'x'))).toBe(ERROR_TOO_LARGE)
    expect(uploadErrorMessage(new ApiError(415, 'x'))).toBe(ERROR_FORMAT)
    expect(uploadErrorMessage(new Error('boom'))).toBe(ERROR_GENERIC)
  })
})
