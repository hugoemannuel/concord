import { act, renderHook, waitFor } from '@testing-library/react-native'
import { ApiError } from '../../../shared/api/client'
import type { Attachment } from '../api/messages'
import type { PickedFile } from '../lib/attachments'
import { useAttachmentDraft } from './useAttachmentDraft'

const pic = (name = 'a.png', over: Partial<PickedFile> = {}): PickedFile => ({ uri: `file:///${name}`, name, mimeType: 'image/png', size: 100, ...over })
const att = (id: string): Attachment => ({ id, kind: 'image', content_type: 'image/png', filename: 'a.png', size_bytes: 100 })

describe('useAttachmentDraft', () => {
  it('cada arquivo sobe ao entrar e vira "done" com o anexo e progresso', async () => {
    const upload = jest.fn().mockImplementation(async (_room, _file, opts) => {
      opts.onProgress(0.5)
      return att('a1')
    })
    const { result } = await renderHook(() => useAttachmentDraft('channel:c1', upload))
    await act(async () => result.current.addFiles([pic()]))
    await waitFor(() => expect(result.current.drafts[0].status).toBe('done'))
    expect(result.current.drafts[0]).toMatchObject({ progress: 1, attachment: { id: 'a1' }, kind: 'image' })
    expect(upload).toHaveBeenCalledWith('channel:c1', expect.objectContaining({ name: 'a.png' }), expect.any(Object))
  })

  it('arquivo recusado não sobe e deixa o motivo; passar de 10 também', async () => {
    const upload = jest.fn().mockResolvedValue(att('x'))
    const { result } = await renderHook(() => useAttachmentDraft('channel:c1', upload))
    await act(async () => result.current.addFiles([pic('a.zip', { mimeType: 'application/zip', size: 101 * 1024 * 1024 })]))
    expect(upload).not.toHaveBeenCalled()
    expect(result.current.errors[0]).toBe('"a.zip" tem mais de 100 MB.')
    await act(async () => result.current.addFiles(Array.from({ length: 11 }, (_, i) => pic(`f${i}.png`))))
    expect(result.current.drafts).toHaveLength(10)
    expect(result.current.errors).toContain('Máximo de 10 arquivos por mensagem.')
  })

  it('falha do upload marca o erro conforme o status', async () => {
    const upload = jest.fn().mockRejectedValue(new ApiError(413, 'x'))
    const { result } = await renderHook(() => useAttachmentDraft('channel:c1', upload))
    await act(async () => result.current.addFiles([pic()]))
    await waitFor(() => expect(result.current.drafts[0].status).toBe('error'))
    expect(result.current.drafts[0].error).toBe('Arquivo maior que 100 MB.')
    expect(result.current.errors).toEqual(['"a.png": Arquivo maior que 100 MB.'])
  })

  it('falhou: tentar de novo sobe o mesmo arquivo', async () => {
    const upload = jest.fn().mockRejectedValueOnce(new ApiError(0, 'x')).mockResolvedValue(att('a1'))
    const { result } = await renderHook(() => useAttachmentDraft('channel:c1', upload))
    await act(async () => result.current.addFiles([pic()]))
    expect(result.current.drafts[0].status).toBe('error')
    await act(async () => result.current.retry(result.current.drafts[0]))
    expect(result.current.drafts[0]).toMatchObject({ status: 'done', attachment: { id: 'a1' } })
    expect(result.current.errors).toEqual([])
  })

  it('remover cancela o envio em andamento e libera a vaga', async () => {
    let signal: AbortSignal | undefined
    const upload = jest.fn().mockImplementation((_r, _f, opts) => {
      signal = opts.signal
      return new Promise(() => {})
    })
    const { result } = await renderHook(() => useAttachmentDraft('channel:c1', upload))
    await act(async () => result.current.addFiles([pic()]))
    await act(async () => result.current.remove(result.current.drafts[0].localId))
    expect(signal?.aborted).toBe(true)
    expect(result.current.drafts).toEqual([])
    await act(async () => result.current.addFiles(Array.from({ length: 10 }, (_, i) => pic(`f${i}.png`))))
    expect(result.current.drafts).toHaveLength(10)
  })

  it('trocar de sala cancela e zera o rascunho', async () => {
    let signal: AbortSignal | undefined
    const upload = jest.fn().mockImplementation((_r, _f, opts) => {
      signal = opts.signal
      return new Promise(() => {})
    })
    const { result, rerender } = await renderHook(({ room }: { room: string }) => useAttachmentDraft(room, upload), { initialProps: { room: 'channel:c1' } })
    await act(async () => result.current.addFiles([pic()]))
    await rerender({ room: 'channel:c2' })
    expect(signal?.aborted).toBe(true)
    expect(result.current.drafts).toEqual([])
  })

  it('upload cancelado (abort) não vira erro', async () => {
    const upload = jest.fn().mockImplementation((_r, _f, opts) => new Promise((_, reject) => opts.signal.addEventListener('abort', () => reject(new ApiError(0, 'aborted')))))
    const { result } = await renderHook(() => useAttachmentDraft('channel:c1', upload))
    await act(async () => result.current.addFiles([pic()]))
    await act(async () => result.current.remove(result.current.drafts[0].localId))
    expect(result.current.errors).toEqual([])
  })

  it('a foto editada entra no lugar do arquivo, cancela o envio antigo e sobe de novo', async () => {
    const signals: AbortSignal[] = []
    let late: ((p: number) => void) | undefined
    const upload = jest.fn().mockImplementation((_r, file: PickedFile, opts) => {
      signals.push(opts.signal)
      if (file.name === 'editada.png') return Promise.resolve(att('a2'))
      late = opts.onProgress
      return new Promise(() => {})
    })
    const { result } = await renderHook(() => useAttachmentDraft('channel:c1', upload))
    await act(async () => result.current.addFiles([pic()]))
    const { localId, file } = result.current.drafts[0]
    const edit = { original: file, state: { turns: 1 } as never }
    await act(async () => result.current.replace(localId, { file: pic('editada.png'), edit }))
    expect(signals[0].aborted).toBe(true)
    await act(async () => late?.(0.3))
    expect(result.current.drafts).toEqual([expect.objectContaining({ localId, status: 'done', progress: 1, attachment: att('a2'), edit })])
  })

  it('anexo que já saiu do rascunho não volta pela edição', async () => {
    const upload = jest.fn().mockResolvedValue(att('a1'))
    const { result } = await renderHook(() => useAttachmentDraft('channel:c1', upload))
    await act(async () => result.current.replace('d-sumiu', { file: pic() }))
    expect(result.current.drafts).toEqual([])
    expect(upload).not.toHaveBeenCalled()
  })
})
