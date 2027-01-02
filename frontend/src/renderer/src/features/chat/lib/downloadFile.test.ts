import { beforeEach, describe, expect, it, vi } from 'vitest'
import { showToast } from '../../../shared/store/toastStore'
import { downloadAttachment } from './downloadFile'

const file = { id: 'a1', filename: 'relatório.pdf' }
const URL_OK = 'https://h/api/media/a1?token=tk'

describe('downloadAttachment', () => {
  const link = vi.fn()
  const mediaUrl = vi.fn()
  beforeEach(() => {
    vi.clearAllMocks()
    mediaUrl.mockResolvedValue(URL_OK)
    vi.spyOn(showToast, 'error').mockImplementation(() => undefined as never)
  })

  it('no app, quem baixa é o main (direto para o disco): o link nunca sai para o navegador', async () => {
    const native = vi.fn().mockResolvedValue('completed')
    await downloadAttachment(file, { mediaUrl, native, link })
    expect(native).toHaveBeenCalledWith(URL_OK)
    expect(link).not.toHaveBeenCalled()
    expect(showToast.error).not.toHaveBeenCalled()
  })

  it('no navegador, o próprio navegador baixa', async () => {
    await downloadAttachment(file, { mediaUrl, link })
    expect(link).toHaveBeenCalledWith(URL_OK, 'relatório.pdf')
  })

  it('desistir na janela de salvar não é erro; cair no meio, sim', async () => {
    await downloadAttachment(file, { mediaUrl, link, native: async () => 'cancelled' })
    expect(showToast.error).not.toHaveBeenCalled()
    await downloadAttachment(file, { mediaUrl, link, native: async () => 'interrupted' })
    expect(showToast.error).toHaveBeenCalledWith('Não deu para salvar o arquivo.')
  })

  it('arquivo que não existe mais: avisa e não baixa', async () => {
    mediaUrl.mockRejectedValue(new Error('404'))
    await downloadAttachment(file, { mediaUrl, link })
    expect(link).not.toHaveBeenCalled()
    expect(showToast.error).toHaveBeenCalledTimes(1)
  })
})
