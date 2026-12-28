import { radiusFor, spacingFor } from './themeShape'

describe('forma do tema', () => {
  it('sem tema próprio nada muda', () => {
    expect(spacingFor({ sm: 8, lg: 16 })).toEqual({ sm: 8, lg: 16 })
    expect(radiusFor({ md: 8 })).toEqual({ md: 8 })
  })
  it('compacta encolhe, confortável abre; cantos em porcentagem do padrão', () => {
    expect(spacingFor({ lg: 16 }, 'compact')).toEqual({ lg: 14 })
    expect(spacingFor({ lg: 16 }, 'comfortable')).toEqual({ lg: 18 })
    expect(spacingFor({ lg: 16 }, 'lixo')).toEqual({ lg: 16 })
    expect([0, 200].map((p) => radiusFor({ md: 8 }, p).md)).toEqual([0, 16])
  })
})
