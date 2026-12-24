import { darkColors } from '../../../shared/theme/tokens'
import { newCustomTheme } from './customThemes'
import { PRESET_SEEDS } from './presetSeeds'
import { inputTheme, presetTheme, savedThemeFor } from './themeColors'

const mine = { ...newCustomTheme(PRESET_SEEDS.claro, []), id: 'abc', gradients: { background: { type: 'linear' as const, angle: 90, colors: ['#ff0000'] } }, glass: 80 }

describe('themeColors', () => {
  it('o Escuro é o padrão dos tokens e o Claro é claro', () => {
    expect(presetTheme('escuro')).toEqual({ scheme: 'dark', colors: darkColors })
    expect(presetTheme('claro')).toMatchObject({ scheme: 'light', colors: { bgPrimary: '#ffffff', white: '#ffffff' } })
  })

  it('tema próprio: todas as cores dos tokens, com fundos opacos mesmo com vidro e degradê', () => {
    const { scheme, colors } = inputTheme(mine)
    expect(scheme).toBe('light')
    expect(Object.keys(colors).sort()).toEqual(Object.keys(darkColors).sort())
    for (const [name, value] of Object.entries(colors)) if (name.startsWith('bg')) expect(value).toMatch(/^#[0-9a-f]{6}$/)
  })

  it('a escolha vira o que é gravado; tema apagado não', () => {
    expect(savedThemeFor('system', [])?.theme.scheme).toBe('light')
    expect(savedThemeFor('forest', [])?.preference).toBe('forest')
    expect(savedThemeFor('custom-abc', [mine])?.preference).toBe('custom-abc')
    expect(savedThemeFor('custom-sumiu', [mine])).toBeNull()
  })
})
