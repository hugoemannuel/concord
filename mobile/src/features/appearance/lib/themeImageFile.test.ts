import { fitted, imageFileProblem } from './themeImageFile'

describe('imagem de fundo do tema', () => {
  it('só PNG, JPEG ou WEBP de até 20 MB', () => {
    expect(imageFileProblem({ mimeType: 'image/png', size: 10 })).toBeNull()
    expect(imageFileProblem({ mimeType: 'image/heic', size: 10 })).toBe('Escolha uma imagem PNG, JPEG ou WEBP.')
    expect(imageFileProblem({ mimeType: 'image/png', size: 21 * 1024 * 1024 })).toBe('A imagem é grande demais (máx. 20 MB).')
  })
  it('reduz para caber, deitada ou em pé, e nunca amplia', () => {
    expect(fitted({ width: 800, height: 600 })).toEqual({ width: 800, height: 600 })
    expect(fitted({ width: 5120, height: 2880 })).toEqual({ width: 2560, height: 1440 })
    expect(fitted({ width: 3000, height: 4000 })).toEqual({ width: 1440, height: 1920 })
  })
})
