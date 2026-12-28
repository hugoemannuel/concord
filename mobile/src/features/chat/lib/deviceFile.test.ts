import { messageTextFile, pastedImageFile } from './deviceFile'

const mockWrites: unknown[][] = []
jest.mock('expo-file-system', () => ({
  Paths: { cache: 'cache' },
  File: function File(_dir: string, name: string) {
    let size = 0
    return {
      uri: `file:///cache/${name}`,
      create: () => {},
      // Como no aparelho: só a escrita imediata já muda o tamanho.
      writeSync: (content: string, options: unknown) => {
        size = content.length
        mockWrites.push([content, options])
      },
      get size() {
        return size
      }
    }
  }
}))

describe('arquivos temporários do campo', () => {
  beforeEach(() => (mockWrites.length = 0))

  it('texto vira message.txt já com o tamanho (sem ele, seria recusado como vazio)', () => {
    expect(messageTextFile('oi gente')).toMatchObject({ name: 'message.txt', mimeType: 'text/plain', size: 8 })
    expect(mockWrites).toEqual([['oi gente', { encoding: 'utf8' }]])
  })

  it('imagem colada: guarda só os dados, sem o prefixo', () => {
    expect(pastedImageFile('data:image/png;base64,QUJD', 40, 30)).toMatchObject({ name: 'imagem.png', mimeType: 'image/png', size: 4, width: 40, height: 30 })
    expect(mockWrites).toEqual([['QUJD', { encoding: 'base64' }]])
  })
})
