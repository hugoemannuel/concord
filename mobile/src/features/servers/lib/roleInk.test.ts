import { contrastRatio } from '../../../shared/lib/contrast'
import { darkColors } from '../../../shared/theme/tokens'
import { inkOf, roleInk, roleInkOnMedia } from './roleInk'

const holographic = { color: 0, color_style: 'holographic' }
const dark = { scheme: 'dark', surfaces: [darkColors.bgPrimary, darkColors.bgSurface] } as const
const light = { scheme: 'light', surfaces: ['#f3f3f4'] } as const
const worst = (colors: string[], surfaces: readonly string[]): number => Math.min(...colors.flatMap((c) => surfaces.map((s) => contrastRatio(c, s))))

describe('inkOf', () => {
  it('sem cor não pinta; a lisa tem uma cor, o degradê duas e a holográfica três', () => {
    expect(inkOf({ color: null }, dark)).toEqual([])
    expect(inkOf({ color: 0xff8800 }, dark)).toEqual(['#ff8800'])
    expect(inkOf({ color: 0xff8800, color_style: 'gradient', color_secondary: 0x3498db }, dark)).toHaveLength(2)
    expect(inkOf(holographic, dark)).toEqual(['#a9c9ff', '#ffbbec', '#ffc3a0'])
  })

  it('cor que sumiria no fundo fica legível nos dois temas', () => {
    const role = { color: 0x000033, color_style: 'gradient', color_secondary: 0xffffee }
    expect(worst(inkOf(role, dark), dark.surfaces)).toBeGreaterThanOrEqual(4.5)
    expect(worst(inkOf(role, light), light.surfaces)).toBeGreaterThanOrEqual(4.5)
  })

  it('a holográfica usa tons mais escuros no tema claro, em vez de virar cinza', () => {
    expect(inkOf(holographic, light)).toEqual(['#2f62c9', '#b83280', '#a8500f'])
  })
})

describe('roleInk', () => {
  it('cores iguais devolvem a mesma lista: reler os cargos não redesenha os nomes', () => {
    expect(roleInk({ color: 0xff8800 })).toBe(roleInk({ color: 0xff8800, color_style: 'solid', color_secondary: null }))
    expect(roleInk(undefined)).toBe(roleInk({ color: null }))
  })
})

describe('roleInkOnMedia', () => {
  it('por cima do vídeo a cor escura clareia até dar para ler na placa', () => {
    expect(worst([...roleInkOnMedia({ color: 0x000033 })], ['#422b25', '#20392c'])).toBeGreaterThanOrEqual(4.5)
    expect(roleInkOnMedia({ color: 0xffbbec })).toEqual(['#ffbbec'])
    expect(roleInkOnMedia(undefined)).toEqual([])
  })
})
