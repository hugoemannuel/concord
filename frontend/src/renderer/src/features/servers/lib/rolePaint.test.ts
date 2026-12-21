import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { contrastRatio, parseColor } from '../../../shared/lib/contrast'
import { parseThemeCss, THEMES } from '../../settings/lib/themes'
import {
  HOLOGRAPHIC_COLORS,
  paintOver,
  roleColors,
  rolePaint,
  roleStops,
  type ColoredRole
} from './rolePaint'

const RENDERER = join(__dirname, '../../..')
const BACKEND = join(RENDERER, '../../../../backend/internal')

const middle = (a: string, b: string): string => {
  const [x, y] = [parseColor(a)!, parseColor(b)!]
  return `rgb(${(x.r + y.r) / 2} ${(x.g + y.g) / 2} ${(x.b + y.b) / 2})`
}

const solid: ColoredRole = { color: 0xff8800 }
const gradient: ColoredRole = {
  color: 0x5865f2,
  color_style: 'gradient',
  color_secondary: 0xeb459e
}
const holographic: ColoredRole = { color: HOLOGRAPHIC_COLORS[0], color_style: 'holographic' }

describe('roleColors', () => {
  it('lisa: só a cor; sem cor, nenhuma', () => {
    expect(roleColors(solid)).toEqual(['#ff8800'])
    expect(roleColors({ color: null })).toEqual([])
    expect(roleColors({ color: null, color_style: 'gradient', color_secondary: 1 })).toEqual([])
  })

  it('degradê: as duas; sem a segunda (dado incompleto) fica lisa', () => {
    expect(roleColors(gradient)).toEqual(['#5865f2', '#eb459e'])
    expect(roleColors({ ...gradient, color_secondary: null })).toEqual(['#5865f2'])
  })

  it('holográfica: as três do preset, as mesmas do servidor', () => {
    const go = readFileSync(join(BACKEND, 'role/color.go'), 'utf8')
    const preset = /HolographicColors = \[3\]int\{([^}]*)\}/.exec(go)?.[1] ?? ''
    expect(preset.split(',').map((n) => Number(n.trim()))).toEqual([...HOLOGRAPHIC_COLORS])
    expect(roleColors(holographic)).toHaveLength(3)
  })

  it('estilo que este app não conhece mostra a primeira cor', () => {
    expect(roleColors({ color: 1, color_style: 'futuro' })).toEqual(['#000001'])
  })
})

describe('rolePaint', () => {
  it('cargo sem cor não pinta; a cor lisa vai como veio', () => {
    expect(rolePaint({ color: null })).toBeUndefined()
    expect(rolePaint(undefined)).toBeUndefined()
    expect(rolePaint(solid)).toEqual({ color: '#ff8800', onDark: '#ff8800', swatch: '#ff8800' })
  })

  it('o degradê vai e volta (a animação não dá salto) e a primeira cor fica de reserva', () => {
    const paint = rolePaint(gradient)
    expect(paint?.color).toBe('#5865f2')
    const stops = /90deg, (.*)\)$/.exec(paint?.vars?.['--role-dark'] ?? '')?.[1].split(', ') ?? []
    expect(stops).toHaveLength(3)
    expect(stops[0]).toBe(stops[2])
    expect(paint?.swatch).toBe('linear-gradient(135deg, #5865f2, #eb459e)')
  })

  it('cores iguais devolvem o mesmo objeto, mesmo com o cargo relido do servidor', () => {
    expect(rolePaint({ ...gradient })).toBe(rolePaint(gradient))
    expect(rolePaint({ ...gradient, color_secondary: 1 })).not.toBe(rolePaint(gradient))
  })

  it('cor lisa escura ganha uma versão que lê por cima do vídeo da call', () => {
    const paint = rolePaint({ color: 0x34495e })
    expect(paint?.color).toBe('#34495e')
    expect(contrastRatio(paint!.onDark, '#1a1a1a')).toBeGreaterThanOrEqual(4.5)
  })
})

// Todas as pontas, e o meio entre elas, leem em qualquer fundo de nome.
describe('contraste do degradê nos temas do app', () => {
  const tokens = parseThemeCss(readFileSync(join(RENDERER, 'assets/theme.css'), 'utf8'))
  const roles: [string, ColoredRole][] = [
    ['azul e rosa', gradient],
    ['holográfica', holographic],
    ['preto e branco', { color: 0, color_style: 'gradient', color_secondary: 0xffffff }],
    ['vermelho e verde', { color: 0xff0000, color_style: 'gradient', color_secondary: 0x00ff00 }],
    ['azul e amarelo', { color: 0x0000ff, color_style: 'gradient', color_secondary: 0xffff00 }]
  ]
  for (const theme of THEMES) {
    const surfaces = ['bg-primary', 'bg-members', 'bg-floating']
      .map((name) => tokens[theme.id][name])
      .filter((value) => parseColor(value)?.a === 1)
    it.each(roles)(`${theme.label}: %s`, (_name, role) => {
      const stops = roleStops(role, theme.scheme)
      const points = [...stops, ...stops.slice(1).map((c, i) => middle(stops[i], c))]
      for (const point of points)
        for (const surface of surfaces)
          expect(contrastRatio(point, surface)).toBeGreaterThanOrEqual(4.5)
    })
  }
})

it('holográfica no tema claro continua colorida (os tons claros virariam cinza)', () => {
  for (const stop of roleStops(holographic, 'light')) {
    const { r, g, b } = parseColor(stop)!
    expect(Math.max(r, g, b) - Math.min(r, g, b)).toBeGreaterThan(80)
  }
})

describe('paintOver (cartão de perfil com fundo próprio)', () => {
  it('usa cores que leem no fundo do cartão, seja qual for o tema do app', () => {
    const vars = paintOver(gradient, ['#f9c9e0'], 'dark')
    expect(vars?.['--role-dark']).toBe(vars?.['--role-light'])
    expect(vars?.['--role-dark']).not.toContain('#eb459e')
  })

  it('o meio do degradê também lê no fundo do cartão', () => {
    const image = paintOver(gradient, ['#1e3a5f'], 'light')!['--role-dark']
    const [a, b] = /90deg, (#\w+), (#\w+)/.exec(image)!.slice(1)
    const base = parseColor('#1e3a5f')!
    const card = `rgb(${base.r * 0.7} ${base.g * 0.7} ${base.b * 0.7})`
    expect(contrastRatio(middle(a, b), card)).toBeGreaterThanOrEqual(4.5)
  })

  it('perfil sem fundo segue o tema do app; cor lisa não tem degradê', () => {
    expect(paintOver(gradient, [], 'light')).toBe(rolePaint(gradient)?.vars)
    expect(paintOver(solid, ['#f9c9e0'], 'dark')).toBeUndefined()
  })
})
