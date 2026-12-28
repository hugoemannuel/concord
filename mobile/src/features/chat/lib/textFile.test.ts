import { fetchTextHead, hasMoreText, previewBox, PREVIEW_BYTES, trimHead, viewerTruncated } from './textFile'

jest.mock('../store/mediaToken', () => ({ ensureMediaToken: jest.fn(), invalidateMediaToken: jest.fn() }))

const response = (text: string, status = 206): Response => ({ ok: status < 400, status, text: async () => text }) as Response

describe('arquivo de texto', () => {
  it('a letra cortada no fim some; servidor que manda tudo fica só com o pedaço pedido', () => {
    expect(trimHead('a\uFFFD', 16)).toBe('a')
    expect(trimHead('ação', 16)).toBe('ação')
    expect(trimHead('abcdef', 3)).toBe('abc')
  })

  it('busca só o começo com Range', async () => {
    const fetchFile = jest.fn(async () => response('# Título\nação'))
    await expect(fetchTextHead('a1', PREVIEW_BYTES, fetchFile)).resolves.toBe('# Título\nação')
    expect(fetchFile).toHaveBeenCalledWith('a1', { headers: { Range: 'bytes=0-16383' } })
  })

  it('erro do servidor vira falha (a prévia mostra o aviso)', async () => {
    await expect(fetchTextHead('a1', PREVIEW_BYTES, async () => response('', 404))).rejects.toThrow()
  })

  it('o espaço da prévia sai do tamanho do arquivo, antes de baixar', () => {
    expect(previewBox(10)).toEqual({ lines: 1, more: false })
    expect(previewBox(100)).toEqual({ lines: 4, more: false })
    expect(previewBox(5000)).toEqual({ lines: 8, more: true })
  })

  it('"Mostrar mais" só quando o texto passa das 8 linhas, contando a linha comprida que quebra', () => {
    expect(hasMoreText('uma\nduas')).toBe(false)
    expect(hasMoreText(Array(9).fill('x').join('\n'))).toBe(true)
    expect(hasMoreText('x'.repeat(400))).toBe(true)
  })

  it('a folha carrega até 1 MB; acima disso avisa com a linha "…"', () => {
    expect(viewerTruncated(1024 * 1024)).toBe(false)
    expect(viewerTruncated(1024 * 1024 + 1)).toBe(true)
  })
})
