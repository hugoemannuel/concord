import { describe, expect, it } from 'vitest'
import { ApiError } from '../../../shared/api/client'
import { accessFailure } from './apiFailure'

describe('accessFailure', () => {
  it('404 e 403 viram "não encontrada" (não revela o painel)', () => {
    expect(accessFailure(new ApiError(404, 'x'))).toBe('not-found')
    expect(accessFailure(new ApiError(403, 'x'))).toBe('not-found')
  })
  it('rede ou outro erro dá para tentar de novo', () => {
    expect(accessFailure(new ApiError(0, 'Request timed out'))).toBe('error')
    expect(accessFailure(new ApiError(500, 'x'))).toBe('error')
    expect(accessFailure(new TypeError('Failed to fetch'))).toBe('error')
  })
})
