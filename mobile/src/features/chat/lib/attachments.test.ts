import type { Attachment } from '../api/messages'
import { acceptFiles, canSubmit, classifyFile, draftStatus, LARGE_FILE_BYTES, uploadErrorMessage, type PickedFile } from './attachments'
import { fitGif, fitMedia, formatBytes, formatDuration, mediaFileUrl, groupAttachments, isTextFile, playableDuration, stickerFileUrl } from './attachments'

const att = (kind: Attachment['kind']): Attachment => ({ id: kind, kind, content_type: 'x/y', filename: 'f', size_bytes: 1 })

describe('anexos', () => {
  it('fitMedia mantém a proporção e nunca aumenta', () => {
    expect(fitMedia(800, 600)).toEqual({ width: 400, height: 300 })
    expect(fitMedia(100, 50)).toEqual({ width: 100, height: 50 })
    expect(fitMedia(300, 1200)).toEqual({ width: 75, height: 300 })
  })
  it('fitMedia sem medidas reserva uma caixa 16:9 do tamanho máximo', () => {
    expect(fitMedia(null, null)).toEqual({ width: 400, height: 225 })
    expect(fitMedia(0, 10, { width: 200, height: 100 })).toEqual({ width: 200, height: 113 })
  })
  it('fitGif: lado maior até 300; sem medidas devolve null', () => {
    expect(fitGif(600, 300)).toEqual({ width: 300, height: 150 })
    expect(fitGif(200, 400)).toEqual({ width: 150, height: 300 })
    expect(fitGif(undefined, 10)).toBeNull()
  })
  it('formatBytes', () => {
    expect(formatBytes(512)).toBe('512 B')
    expect(formatBytes(1536)).toBe('1,5 KB')
    expect(formatBytes(5 * 1024 * 1024)).toBe('5 MB')
  })
  it('urls de arquivo e figurinha levam o token codificado', () => {
    expect(mediaFileUrl('https://a/api', 'm1', 'a b')).toBe('https://a/api/media/m1?token=a%20b')
    expect(stickerFileUrl('https://a/api', 's/1', 't')).toBe('https://a/api/stickers/s%2F1/file?token=t')
    expect(stickerFileUrl('https://a/api', 's1')).toBe('https://a/api/stickers/s1/file')
  })
  it('groupAttachments põe cada tipo no seu lugar, sem perder o arquivo comum', () => {
    const groups = groupAttachments([att('image'), att('audio'), att('file'), att('video')])
    expect(Object.fromEntries(Object.entries(groups).map(([place, list]) => [place, list.map((a) => a.kind)]))).toEqual({ images: ['image'], videos: ['video'], audios: ['audio'], files: ['file'] })
  })
  it('isTextFile: só arquivo comum que o servidor viu como texto', () => {
    expect(isTextFile({ kind: 'file', content_type: 'text/plain; charset=utf-8' })).toBe(true)
    expect(isTextFile({ kind: 'file', content_type: 'application/pdf' })).toBe(false)
  })
})

const file = (over: Partial<PickedFile> = {}): PickedFile => ({ uri: 'file:///a.png', name: 'a.png', mimeType: 'image/png', size: 1000, ...over })

describe('anexos a enviar', () => {
  it('classifica por MIME (com parâmetros) e, sem MIME, pela extensão', () => {
    expect(classifyFile(file({ mimeType: 'IMAGE/PNG; x=1' }))).toEqual({ ok: true, kind: 'image' })
    expect(classifyFile(file({ name: 'voz.m4a', mimeType: '' }))).toEqual({ ok: true, kind: 'audio' })
    expect(classifyFile(file({ name: 'v.mp4', mimeType: 'video/mp4' }))).toEqual({ ok: true, kind: 'video' })
  })
  it('qualquer outro tipo vai como arquivo', () => {
    expect(classifyFile(file({ name: 'nota.pdf', mimeType: 'application/pdf' }))).toEqual({ ok: true, kind: 'file' })
    expect(classifyFile(file({ name: 'x.exe', mimeType: 'application/x-msdownload' }))).toEqual({ ok: true, kind: 'file' })
    expect(classifyFile(file({ name: 'semextensao', mimeType: '' }))).toEqual({ ok: true, kind: 'file' })
  })
  it('recusa vazio e maior que 100 MB (25 MB no comentário de proposta)', () => {
    expect(classifyFile(file({ size: 0 }))).toMatchObject({ ok: false, error: '"a.png" está vazio.' })
    expect(classifyFile(file({ size: 101 * 1024 * 1024 }))).toMatchObject({ ok: false, error: '"a.png" tem mais de 100 MB.' })
    expect(classifyFile(file({ size: 26 * 1024 * 1024 }), LARGE_FILE_BYTES)).toMatchObject({ ok: false, error: '"a.png" tem mais de 25 MB.' })
  })
  it('imagem acima de 25 MB vai como arquivo; vídeo continua vídeo', () => {
    expect(classifyFile(file({ size: LARGE_FILE_BYTES }))).toEqual({ ok: true, kind: 'image' })
    expect(classifyFile(file({ size: LARGE_FILE_BYTES + 1 }))).toEqual({ ok: true, kind: 'file' })
    expect(classifyFile(file({ mimeType: 'video/mp4', size: 90 * 1024 * 1024 }))).toEqual({ ok: true, kind: 'video' })
  })
  it('recusa do arquivo grande e conexão que caiu têm aviso próprio', () => {
    expect(uploadErrorMessage(507, 'large_uploads_paused')).toMatch(/só arquivos de até 25 MB/)
    expect(uploadErrorMessage(429, 'large_upload_limit')).toMatch(/20 arquivos grandes/)
    expect(uploadErrorMessage(0)).toBe('A conexão caiu durante o envio. Tente de novo.')
    expect(uploadErrorMessage(413, undefined, LARGE_FILE_BYTES)).toBe('Arquivo maior que 25 MB.')
  })
  it('acceptFiles respeita o máximo de 10 por mensagem', () => {
    const many = Array.from({ length: 4 }, (_, i) => file({ name: `f${i}.png` }))
    const { accepted, errors } = acceptFiles(8, many)
    expect(accepted).toHaveLength(2)
    expect(errors).toEqual(['Máximo de 10 arquivos por mensagem.'])
    expect(acceptFiles(0, [file({ size: 0 })]).accepted).toHaveLength(0)
  })
  it('mensagens de erro de upload', () => {
    expect([413, 415, 507, 403, 500].map((status) => uploadErrorMessage(status))).toEqual([
      'Arquivo maior que 100 MB.',
      'Tipo de arquivo não aceito.',
      'Servidor sem espaço para novos arquivos.',
      'Você não pode enviar arquivos aqui.',
      'Falha ao enviar o arquivo.'
    ])
  })
  it('draftStatus e canSubmit: só envia com nada subindo/falho e texto ou anexo pronto', () => {
    const done = { status: 'done' as const, attachment: { id: 'a1' } as never }
    const up = { status: 'uploading' as const }
    const bad = { status: 'error' as const }
    expect(draftStatus([done, up, bad])).toEqual({ readyIds: ['a1'], uploading: true, failed: true })
    expect(canSubmit('', [])).toBe(false)
    expect(canSubmit('oi', [])).toBe(true)
    expect(canSubmit('', [done])).toBe(true)
    expect(canSubmit('oi', [done, up])).toBe(false)
    expect(canSubmit('oi', [bad])).toBe(false)
  })

  it('duração do áudio como no desktop', () => {
    expect(formatDuration(7000)).toBe('0:07')
    expect(formatDuration(65_000)).toBe('1:05')
    expect(formatDuration(3_723_000)).toBe('1:02:03')
    expect(playableDuration(Infinity, 7000)).toBe(7)
    expect(playableDuration(12.5, 7000)).toBe(12.5)
    expect(playableDuration(NaN, null)).toBeNull()
  })
})
