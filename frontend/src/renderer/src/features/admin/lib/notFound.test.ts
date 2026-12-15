import { describe, expect, it } from 'vitest'
import { ApiError } from '../../../shared/api/client'
import { isNotFound } from './notFound'

describe('isNotFound', () => {
  it('só o 404 é "não existe"; rede e outros erros dão para tentar de novo', () => {
    expect(isNotFound(new ApiError(404, 'não encontrado'))).toBe(true)
    expect(isNotFound(new ApiError(403, 'x'))).toBe(false)
    expect(isNotFound(new ApiError(0, 'Request timed out'))).toBe(false)
    expect(isNotFound(new Error('rede'))).toBe(false)
  })
})
