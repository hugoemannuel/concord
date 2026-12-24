import { darkenToRead, legible } from './legible'

describe('legible', () => {
  it('no tema escuro a cor não muda', () => {
    expect(legible('#fcd34d')).toBe('#fcd34d')
  })

  it('no claro, amarelo e branco escurecem; o que já se lê fica igual', () => {
    expect(darkenToRead('#fcd34d')).not.toBe('#fcd34d')
    expect(darkenToRead('#ffffff')).toMatch(/^#([0-9a-f]{2})\1\1$/)
    expect(darkenToRead('#1e1b4b')).toBe('#1e1b4b')
  })

  it('valor que não é hex passa direto (e não trava)', () => {
    expect(darkenToRead('transparent')).toBe('transparent')
  })
})
