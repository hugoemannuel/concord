import { describe, expect, it } from 'vitest'
import { ApiError } from '../../../shared/api/client'
import { saveErrorText } from './saveDraft'

describe('saveErrorText', () => {
  it('o limite tem texto próprio; o resto usa o padrão', () => {
    const limit = Object.assign(Object.create(ApiError.prototype) as ApiError, { code: 'limit' })
    expect(saveErrorText(limit, 'Falhou.')).toContain('limite')
    expect(saveErrorText(new Error('internal error'), 'Falhou.')).toBe('Falhou.')
  })
})
