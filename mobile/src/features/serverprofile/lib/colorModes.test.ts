// Cópia do desktop (frontend/src/renderer/src/features/serverprofile/lib/colorModes.test.ts): mantenha os dois iguais.
import type { ServerTheme } from '../api/serverProfile'
import { backgroundMode, colorsInUse, withBackgroundMode, withDetailMode } from './colorModes'
import { DEFAULT_SERVER_THEME, sameTheme } from './themeCustom'

const image = '/api/server-profile-images/01234567-89ab-cdef-0123-456789abcdef'
const HEX = /^#[0-9a-f]{6}$/

describe('colorsInUse', () => {
  it('sem fundo: as cores do tema escuro do app', () => {
    const used = colorsInUse(DEFAULT_SERVER_THEME)
    expect(used).toMatchObject({ background: '#1a1a1e', text: '#efeff1' })
    expect(used.border).toMatch(HEX)
  })

  it('com fundo pronto e imagem: sempre cores cheias, prontas para o seletor', () => {
    const used = colorsInUse({ starter: 'oceano', image, dim: 50 })
    expect(used.background).toBe('#08202e')
    for (const color of Object.values(used)) expect(color).toMatch(HEX)
  })
})

describe('cor do fundo', () => {
  const solid = withBackgroundMode({ ...DEFAULT_SERVER_THEME, starter: 'oceano' }, 'solid')

  it('cor única abre na cor que já estava à vista', () => {
    expect(solid.custom).toEqual({ colors: ['#08202e'] })
    expect(backgroundMode(solid)).toBe('solid')
  })

  it('degradê parte da cor escolhida, e um pronto fica como está', () => {
    const gradient = withBackgroundMode(solid, 'gradient')
    expect(gradient.custom!.colors).toHaveLength(2)
    expect(gradient.custom!.colors![0]).toBe('#08202e')
    expect(backgroundMode(gradient)).toBe('gradient')
    const mine: ServerTheme = { ...solid, custom: { colors: ['#ff0000', '#00ff00'], angle: 90 } }
    expect(withBackgroundMode(mine, 'gradient').custom).toEqual(mine.custom)
    expect(withBackgroundMode(mine, 'solid').custom).toEqual({ colors: ['#ff0000'] })
  })

  it('automática tira a cor e a direção', () => {
    const next = withBackgroundMode({ ...solid, custom: { colors: ['#ff0000', '#00ff00'], angle: 90, blur: 3 } }, 'auto')
    expect(next.custom).toEqual({ blur: 3 })
    expect(backgroundMode(next)).toBe('auto')
  })
})

describe('borda e texto', () => {
  it('escolher abre na cor em uso; escolhida, continua; automática, sai', () => {
    const picked = withDetailMode(DEFAULT_SERVER_THEME, 'text', 'custom')
    expect(picked.custom).toEqual({ text: '#efeff1' })
    const mine = { ...DEFAULT_SERVER_THEME, custom: { border: '#00ff00' } }
    expect(withDetailMode(mine, 'border', 'custom')).toEqual(mine)
    expect(sameTheme(withDetailMode(mine, 'border', 'auto'), DEFAULT_SERVER_THEME)).toBe(true)
  })
})
