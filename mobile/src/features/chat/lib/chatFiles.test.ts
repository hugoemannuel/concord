import * as Clipboard from 'expo-clipboard'
import { File } from 'expo-file-system'
import { startActivityAsync } from 'expo-intent-launcher'
import { shareAsync } from 'expo-sharing'
import type { Attachment } from '../api/messages'
import { attachmentFile, cachedChatFile, copyChatImage, openChatFile, remoteImage, safeFilename, saveChatFile, shareChatFile, type ChatFile } from './chatFiles'

const mockDisk: Record<string, number> = {}
const mockWrite = jest.fn()
const mockClose = jest.fn()
/** Os pedaços que o arquivo baixado devolve, um por leitura. */
const mockSource: Uint8Array[] = []
const mockPreview = jest.fn()
let mockCanPreview = true
jest.mock('expo-clipboard', () => ({ setImageAsync: jest.fn() }))
jest.mock('expo-sharing', () => ({ shareAsync: jest.fn() }))
jest.mock('expo-intent-launcher', () => ({ startActivityAsync: jest.fn() }))
jest.mock('expo-file-system', () => {
  const path = (parts: (string | { uri: string })[]) => parts.map((p) => (typeof p === 'string' ? p : p.uri)).join('/')
  const File = jest.fn().mockImplementation((...parts: string[]) => {
    const uri = path(parts)
    return {
      uri,
      exists: uri in mockDisk,
      size: mockDisk[uri],
      base64: async () => 'QUJD',
      open: () => ({
        readBytes: async (max: number) => mockSource.splice(0, max > 0 ? 1 : 0)[0] ?? new Uint8Array(),
        writeBytes: async (chunk: Uint8Array) => mockWrite(uri, [...chunk]),
        close: mockClose
      }),
      canPreview: async () => mockCanPreview,
      preview: mockPreview
    }
  })
  return {
    Paths: { cache: 'cache' },
    FileMode: { ReadOnly: 'r', WriteOnly: 'w' },
    Directory: jest.fn().mockImplementation((...parts: string[]) => ({ uri: path(parts), create: jest.fn() })),
    File: Object.assign(File, { downloadFileAsync: jest.fn().mockResolvedValue({}) })
  }
})
const mockTokens = ['velho', 'novo']
const mockInvalidate = jest.fn(() => mockTokens.shift())
jest.mock('../store/mediaToken', () => ({ ensureMediaToken: async () => mockTokens[0], invalidateMediaToken: () => mockInvalidate() }))

const pdf: ChatFile = { id: 'f1', filename: 'relatório/2026.pdf', mimeType: 'application/pdf', sizeBytes: 1536 }
const LOCAL = 'cache/conversa/f1/relatório_2026.pdf'

it('anexo de comentário de proposta leva o endereço público; o da conversa, só o id', () => {
  const anexo = { id: 'a1', filename: 'foto.png', content_type: 'image/png', size_bytes: 9 } as Attachment
  expect(attachmentFile(anexo)).toEqual({ id: 'a1', filename: 'foto.png', mimeType: 'image/png', sizeBytes: 9 })
  expect(attachmentFile({ ...anexo, url: '/api/proposal-comment-media/a1' }).src).toMatch(/^https?:.*\/api\/proposal-comment-media\/a1$/)
})

beforeEach(() => {
  jest.clearAllMocks()
  mockCanPreview = true
  mockTokens.splice(0, mockTokens.length, 'velho', 'novo')
  for (const key of Object.keys(mockDisk)) delete mockDisk[key]
})

describe('arquivos da conversa', () => {
  it('nome sem barra nem caractere proibido, e nunca vazio', () => {
    expect(safeFilename('a/b\\c:d?.pdf')).toBe('a_b_c_d_.pdf')
    expect(safeFilename('...')).toBe('arquivo')
  })

  it('imagem de cartão de bot: o tipo sai da extensão; sem ela, JPEG', () => {
    expect(remoteImage('https://x.co/a/mapa.PNG?w=2#z', 'Mapa')).toEqual({ id: 'mapa.PNG', filename: 'Mapa.png', mimeType: 'image/png', src: 'https://x.co/a/mapa.PNG?w=2#z' })
    expect(remoteImage('https://x.co/', '')).toMatchObject({ id: 'imagem', filename: 'imagem.jpg', mimeType: 'image/jpeg' })
    expect(remoteImage('https://x.co/f.exe', 'Foto')).toMatchObject({ filename: 'Foto.jpg', mimeType: 'image/jpeg' })
  })

  it('baixa com o nome original; inteiro no aparelho, não baixa de novo; cortado, baixa', async () => {
    expect((await cachedChatFile(pdf)).uri).toBe(LOCAL)
    expect(File.downloadFileAsync).toHaveBeenCalledWith(expect.stringMatching(/\/media\/f1\?token=velho$/), expect.anything(), { idempotent: true })
    mockDisk[LOCAL] = 1536
    await cachedChatFile(pdf)
    expect(File.downloadFileAsync).toHaveBeenCalledTimes(1)
    mockDisk[LOCAL] = 700
    await cachedChatFile(pdf)
    expect(File.downloadFileAsync).toHaveBeenCalledTimes(2)
  })

  it('token vencido: pede outro e tenta uma vez; a segunda falha chega em quem pediu', async () => {
    jest.mocked(File.downloadFileAsync).mockRejectedValueOnce(new Error('401'))
    await cachedChatFile(pdf)
    expect(File.downloadFileAsync).toHaveBeenLastCalledWith(expect.stringMatching(/token=novo$/), expect.anything(), expect.anything())
    jest.mocked(File.downloadFileAsync).mockRejectedValueOnce(new Error('404')).mockRejectedValueOnce(new Error('404'))
    await expect(cachedChatFile(pdf)).rejects.toThrow('404')
  })

  it('abrir usa o app do aparelho; sem app para o tipo, avisa com false', async () => {
    expect(await openChatFile(pdf)).toBe(true)
    expect(mockPreview).toHaveBeenCalledWith({ mimeType: 'application/pdf', title: 'relatório/2026.pdf' })
    mockCanPreview = false
    expect(await openChatFile(pdf)).toBe(false)
  })

  it('salvar grava no lugar escolhido, aos pedaços; desistir não é erro', async () => {
    mockSource.push(Uint8Array.of(1, 2), Uint8Array.of(3))
    jest.mocked(startActivityAsync).mockResolvedValueOnce({ resultCode: -1, data: 'content://downloads/9' }).mockResolvedValueOnce({ resultCode: 0 })
    expect(await saveChatFile(pdf)).toBe(true)
    expect(mockWrite.mock.calls).toEqual([
      ['content://downloads/9', [1, 2]],
      ['content://downloads/9', [3]]
    ])
    expect(mockClose).toHaveBeenCalledTimes(2)
    expect(await saveChatFile(pdf)).toBe(false)
    expect(mockWrite).toHaveBeenCalledTimes(2)
  })

  it('compartilhar e copiar usam o arquivo baixado; imagem com endereço próprio não pede token', async () => {
    await shareChatFile(pdf)
    expect(shareAsync).toHaveBeenCalledWith(LOCAL, { mimeType: 'application/pdf' })
    await copyChatImage({ id: 'x', filename: 'a.png', mimeType: 'image/png', src: 'https://a/x.png' })
    expect(File.downloadFileAsync).toHaveBeenLastCalledWith('https://a/x.png', expect.anything(), expect.anything())
    expect(Clipboard.setImageAsync).toHaveBeenCalledWith('QUJD')
  })
})
