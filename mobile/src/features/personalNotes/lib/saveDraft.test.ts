import { ApiError } from '../../../shared/api/client'
import { saveDraft, saveErrorText } from './saveDraft'

describe('saveDraft', () => {
  it('sem mudança não chama o servidor', async () => {
    const save = jest.fn()
    expect(await saveDraft(null, 'x', save, jest.fn())).toBe('unchanged')
    expect(await saveDraft(' x ', 'x', save, jest.fn())).toBe('unchanged')
    expect(save).not.toHaveBeenCalled()
  })

  it('apagar tudo é uma mudança', async () => {
    const save = jest.fn().mockResolvedValue(undefined)
    expect(await saveDraft('', 'x', save, jest.fn())).toBe('saved')
    expect(save).toHaveBeenCalledWith('')
  })

  it('a falha vira aviso, não exceção', async () => {
    const onError = jest.fn()
    const err = new Error('offline')
    expect(await saveDraft('novo', '', () => Promise.reject(err), onError)).toBe('failed')
    expect(onError).toHaveBeenCalledWith(err)
  })
})

describe('saveErrorText', () => {
  it('o limite tem texto próprio; o resto usa o padrão', () => {
    const limit = Object.assign(Object.create(ApiError.prototype) as ApiError, { code: 'limit' })
    expect(saveErrorText(limit, 'Falhou.')).toContain('limite')
    expect(saveErrorText(new Error('internal error'), 'Falhou.')).toBe('Falhou.')
  })
})
