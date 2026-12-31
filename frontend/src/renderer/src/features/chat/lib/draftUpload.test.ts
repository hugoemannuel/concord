import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ApiError } from '../../../shared/api/client'
import type { Attachment } from '../api/messages'
import { newDraft, uploadDraft, uploadFailure, type DraftUploader } from './draftUpload'

vi.mock('./readMediaMeta', () => ({ readMediaMeta: vi.fn(async () => ({ width: 10 })) }))

const attachment = { id: 'a1' } as Attachment
const clip = new File(['x'], 'clipe.mp4', { type: 'video/mp4' })

describe('uploadDraft', () => {
  const update = vi.fn()
  const notify = vi.fn()
  let controller: AbortController
  const run = (upload: DraftUploader): Promise<void> =>
    uploadDraft(newDraft(clip, 'file'), { room: 'channel:c1', upload, accept: 'any', signal: controller.signal, update, notify })

  beforeEach(() => {
    vi.clearAllMocks()
    controller = new AbortController()
  })

  it('sobe com as medidas, conta o andamento e guarda o anexo', async () => {
    const upload = vi.fn<DraftUploader>(async (_room, _file, _meta, opts) => {
      opts?.onProgress?.(0.4)
      return attachment
    })
    await run(upload)
    expect(upload).toHaveBeenCalledWith('channel:c1', clip, { filename: 'clipe.mp4', width: 10 }, expect.anything())
    expect(update.mock.calls).toEqual([[{ progress: 0.4 }], [{ status: 'done', progress: 1, attachment }]])
    expect(notify).not.toHaveBeenCalled()
  })

  it('recusado: o motivo fica no cartão e no aviso', async () => {
    await run(async () => Promise.reject(new ApiError(413, 'x')))
    expect(update).toHaveBeenCalledWith({ status: 'error', error: 'Arquivo maior que 100 MB.' })
    expect(notify).toHaveBeenCalledWith('"clipe.mp4": Arquivo maior que 100 MB.')
  })

  it('cancelado antes ou no meio: o cartão não muda mais', async () => {
    await run(async () => {
      controller.abort()
      throw new ApiError(0, 'aborted')
    })
    const upload = vi.fn<DraftUploader>()
    await run(upload)
    expect(upload).not.toHaveBeenCalled()
    expect(update).not.toHaveBeenCalled()
    expect(notify).not.toHaveBeenCalled()
  })
})

it('uploadFailure: o código do servidor vale; sem resposta, a conexão caiu', () => {
  expect(uploadFailure(new ApiError(507, 'x', 'large_uploads_paused'))).toMatch(/pouco espaço/)
  expect(uploadFailure(new ApiError(413, 'x'), 'media')).toBe('Arquivo maior que 25 MB.')
  expect(uploadFailure(new Error('x'))).toBe('A conexão caiu durante o envio. Tente de novo.')
})

it('newDraft: só foto e vídeo ganham prévia', () => {
  vi.stubGlobal('URL', { createObjectURL: () => 'blob:1' })
  expect(newDraft(clip, 'video')).toMatchObject({ previewUrl: 'blob:1', status: 'uploading', progress: 0 })
  expect(newDraft(clip, 'file').previewUrl).toBeNull()
  vi.unstubAllGlobals()
})
