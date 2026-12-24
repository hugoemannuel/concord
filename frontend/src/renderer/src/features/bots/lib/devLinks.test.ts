import { describe, expect, it } from 'vitest'
import { originOfApi } from './devLinks'

describe('de onde o app fala com a Salinha', () => {
  it('desktop: a origem da API; web: a da própria página (a API é relativa)', () => {
    expect(originOfApi('https://app.x/api', undefined)).toBe('https://app.x')
    expect(originOfApi('https://app.x/api', 'file://')).toBe('https://app.x')
    expect(originOfApi('/api', 'https://eu.casa')).toBe('https://eu.casa')
  })
})
