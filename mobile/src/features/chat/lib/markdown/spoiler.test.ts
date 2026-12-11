// Cópia do desktop (frontend/src/renderer/src/features/chat/lib/markdown): mantenha os dois iguais.
import { isRevealKey } from './spoiler'

describe('isRevealKey', () => {
  it('Enter e Espaço revelam; o resto não', () => {
    expect(isRevealKey('Enter')).toBe(true)
    expect(isRevealKey(' ')).toBe(true)
    expect(isRevealKey('Tab')).toBe(false)
    expect(isRevealKey('a')).toBe(false)
  })
})
