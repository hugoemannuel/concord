import { describe, expect, it } from 'vitest'
import { roleIconFileError } from './roleIconFile'

describe('roleIconFileError', () => {
  it('aceita PNG, JPEG e WebP', () => {
    for (const type of ['image/png', 'image/jpeg', 'image/webp']) {
      expect(roleIconFileError({ type })).toBeNull()
    }
  })

  it('recusa GIF e o que não é imagem', () => {
    for (const type of ['image/gif', 'image/svg+xml', 'application/pdf', '']) {
      expect(roleIconFileError({ type })).toBe('Use uma imagem PNG, JPEG ou WebP.')
    }
  })
})
