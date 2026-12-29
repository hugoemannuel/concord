import { cardBorder } from './cardBorder'
import { resolveProfileTheme, type ProfileTheme } from './profileTheme'

const border = (theme: Partial<ProfileTheme>) => cardBorder(resolveProfileTheme(theme))
const solid = { border: 'solid', border_colors: ['#112233'] }

describe('cardBorder', () => {
  it('cor sólida no padrão: sem anel, sem brilho e parada', () => {
    expect(border(solid)).toMatchObject({ kind: 'solid', ring: null, spinMs: null, glow: null })
  })

  it('"Girar" põe um reflexo branco correndo na cor sólida e fecha o degradê nele mesmo', () => {
    expect(border({ ...solid, border_animation: 'spin' })).toMatchObject({ spinMs: 3000, ring: { colors: ['#112233', '#112233', '#ffffff', '#112233'] } })
    expect(border({ border: 'gradient', border_colors: ['#111111', '#222222'], border_animation: 'spin' }).ring?.colors).toEqual(['#111111', '#222222', '#111111'])
  })

  it('o arco-íris gira sempre, mais rápido em "Girar", e para em "Parada"', () => {
    expect(border({ border: 'rainbow' }).spinMs).toBe(4000)
    expect(border({ border: 'rainbow', border_animation: 'spin' }).spinMs).toBe(1600)
    expect(border({ border: 'rainbow', border_animation: 'static' }).spinMs).toBeNull()
  })

  it('o neon brilha e pulsa; "Pulsar" acelera e vale para qualquer borda; "Parada" só acende', () => {
    const neon = { border: 'neon', border_colors: ['#ec4899'] }
    expect(border(neon).glow).toEqual({ color: '#ec4899', steady: true, rest: 0.35, pulseMs: 2400 })
    expect(border({ ...neon, border_animation: 'pulse' }).glow).toMatchObject({ rest: 0.5, pulseMs: 1300 })
    expect(border({ ...neon, border_animation: 'static' }).glow?.pulseMs).toBeNull()
    expect(border({ border: 'rainbow', border_animation: 'pulse' }).glow).toMatchObject({ steady: false, color: '#c084fc' })
  })

  it('sem borda, a animação escolhida não acende nada', () => {
    expect(border({ border: 'none', border_animation: 'pulse' })).toMatchObject({ width: 0, glow: null, spinMs: null })
  })
})
