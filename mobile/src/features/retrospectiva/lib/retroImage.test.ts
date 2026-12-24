import * as Clipboard from 'expo-clipboard'
import { Directory } from 'expo-file-system'
import { shareAsync } from 'expo-sharing'
import { runImageAction } from './retroImage'

const mockWrite = jest.fn()
const mockCreateFile = jest.fn(() => ({ write: mockWrite }))
jest.mock('expo-clipboard', () => ({ setImageAsync: jest.fn().mockResolvedValue(undefined) }))
jest.mock('expo-sharing', () => ({ shareAsync: jest.fn().mockResolvedValue(undefined) }))
jest.mock('expo-file-system', () => ({
  Paths: { cache: 'cache' },
  Directory: { pickDirectoryAsync: jest.fn() },
  File: jest.fn().mockImplementation((...parts: string[]) => ({ uri: parts.join('/'), create: jest.fn(), write: mockWrite }))
}))

beforeEach(() => jest.clearAllMocks())

describe('runImageAction', () => {
  it('compartilhar grava no cache e abre a folha do sistema', async () => {
    expect(await runImageAction('share', 'AAA', 2026)).toBe(true)
    expect(mockWrite).toHaveBeenCalledWith('AAA', { encoding: 'base64' })
    expect(shareAsync).toHaveBeenCalledWith('cache/retrospectiva-salinha-2026.png', { mimeType: 'image/png' })
  })

  it('salvar grava na pasta escolhida; desistir da pasta não é erro', async () => {
    jest.mocked(Directory.pickDirectoryAsync).mockResolvedValueOnce({ createFile: mockCreateFile } as never).mockRejectedValueOnce(new Error('cancelado'))
    expect(await runImageAction('save', 'AAA', 2026)).toBe(true)
    expect(mockCreateFile).toHaveBeenCalledWith('retrospectiva-salinha-2026.png', 'image/png')
    expect(await runImageAction('save', 'AAA', 2026)).toBe(false)
    expect(mockWrite).toHaveBeenCalledTimes(1)
  })

  it('copiar manda a imagem para a área de transferência', async () => {
    await runImageAction('copy', 'AAA', 2026)
    expect(Clipboard.setImageAsync).toHaveBeenCalledWith('AAA')
  })
})
