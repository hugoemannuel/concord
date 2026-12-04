import { ApiError } from '../../../shared/api/client'
import { emojiFileError, emojiNameError, emojiNameFromFile, ERROR_FORMAT, ERROR_GENERIC, ERROR_TOO_LARGE, stickerFileError, stickerFormError, stickerNameFromFile, uploadErrorMessage } from './expressionUpload'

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
    expect(stickerFileError(img('image/jpeg'))).toBe('Apenas imagens PNG, WebP ou GIF são suportadas.')
    expect(stickerFileError(img('image/png', 2 * 1024 * 1024))).toBe('A imagem deve ter no máximo 1 MB.')
    expect(stickerFormError(null, 'x')).toBe('Selecione uma imagem para a figurinha.')
    expect(stickerFormError(img('image/png'), '  ')).toBe('Dê um nome para a figurinha.')
    expect(stickerFormError(img('image/png'), 'x'.repeat(33))).toBe('O nome pode ter no máximo 32 caracteres.')
    expect(stickerFormError(img('image/png'), 'oi')).toBeNull()
    expect(stickerNameFromFile('risada.gif')).toBe('risada')
  })

  it('erro do envio: só texto aprovado', () => {
    expect(uploadErrorMessage(new ApiError(409, 'Já existe um emoji com esse nome neste servidor.'))).toBe('Já existe um emoji com esse nome neste servidor.')
    expect(uploadErrorMessage(new ApiError(413, 'x'))).toBe(ERROR_TOO_LARGE)
    expect(uploadErrorMessage(new ApiError(415, 'x'))).toBe(ERROR_FORMAT)
    expect(uploadErrorMessage(new Error('boom'))).toBe(ERROR_GENERIC)
  })
})
