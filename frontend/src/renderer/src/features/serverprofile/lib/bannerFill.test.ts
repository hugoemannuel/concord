import { describe, expect, it } from 'vitest'
import type { ServerArt } from '../api/serverProfile'
import {
  addStop,
  fillCss,
  fillInk,
  fillMode,
  GRADIENT_ANGLES,
  removeStop,
  sameArt,
  setStop,
  startGradient,
  startSolid,
  withAngle
} from './bannerFill'

const palette: ServerArt = { preset: 'azul', image: '' }

describe('fillCss', () => {
  it('uma cor é sólida', () => {
    expect(fillCss(['#ff0000'], 90)).toBe('linear-gradient(#ff0000, #ff0000)')
  })
  it('duas a quatro cores viram degradê no ângulo', () => {
    expect(fillCss(['#ff0000', '#0000ff'], 135)).toBe('linear-gradient(135deg, #ff0000, #0000ff)')
    expect(fillCss(['#000000', '#111111', '#222222', '#333333'], 0)).toBe(
      'linear-gradient(0deg, #000000, #111111, #222222, #333333)'
    )
  })
  it('nada que não seja #rrggbb entra no CSS', () => {
    expect(fillCss(['red', '#ff0000'], 90)).toBeNull()
    expect(fillCss(['#ff0000);background:url(x'], 90)).toBeNull()
    expect(fillCss([], 90)).toBeNull()
    expect(fillCss(['#000000', '#000000', '#000000', '#000000', '#000000'], 90)).toBeNull()
  })
  it('ângulo fora de 0–359 vira o padrão (para baixo)', () => {
    expect(fillCss(['#000000', '#ffffff'], 999)).toBe('linear-gradient(180deg, #000000, #ffffff)')
    expect(fillCss(['#000000', '#ffffff'], Number.NaN)).toBe('linear-gradient(180deg, #000000, #ffffff)')
  })
})

describe('fillMode', () => {
  it('paleta, cor ou degradê pelo número de cores', () => {
    expect(fillMode(palette)).toBe('palette')
    expect(fillMode({ ...palette, colors: ['#ff0000'] })).toBe('solid')
    expect(fillMode({ ...palette, colors: ['#ff0000', '#00ff00'] })).toBe('gradient')
  })
  it('com imagem a cor própria não está em uso (o editor fecha, como a paleta)', () => {
    expect(fillMode({ preset: '', image: '/api/server-profile-images/x', colors: ['#ff0000'] })).toBe('palette')
  })
})

describe('startSolid e startGradient', () => {
  it('a cor única parte do degradê da paleta escolhido', () => {
    expect(startSolid(palette)).toEqual({ preset: 'azul', image: '', colors: ['#1f97e6'], angle: 0 })
  })
  it('a cor única parte da primeira cor do degradê próprio', () => {
    expect(startSolid({ ...palette, colors: ['#123456', '#654321'], angle: 90 }).colors).toEqual(['#123456'])
  })
  it('o degradê parte da cor única com uma segunda, para baixo', () => {
    const art = startGradient({ ...palette, colors: ['#ff0000'] })
    expect(art.colors).toHaveLength(2)
    expect(art.colors?.[0]).toBe('#ff0000')
    expect(art.angle).toBe(180)
  })
  it('o degradê que já existe fica como está', () => {
    const art = { ...palette, colors: ['#ff0000', '#00ff00', '#0000ff'], angle: 45 }
    expect(startGradient(art)).toEqual(art)
  })
  it('escolher a cor própria tira a imagem', () => {
    expect(startSolid({ preset: '', image: '/api/server-profile-images/x' }).image).toBe('')
    expect(startGradient({ preset: '', image: '/api/server-profile-images/x' }).image).toBe('')
  })
})

describe('paradas e ângulo', () => {
  const art: ServerArt = { preset: '', image: '', colors: ['#ff0000', '#0000ff'], angle: 180 }
  it('troca uma cor', () => {
    expect(setStop(art, 1, '#00ff00').colors).toEqual(['#ff0000', '#00ff00'])
  })
  it('acrescenta até quatro', () => {
    const three = addStop(art)
    expect(three.colors).toHaveLength(3)
    expect(addStop(addStop(three)).colors).toHaveLength(4)
  })
  it('tira, mas fica com pelo menos duas', () => {
    const three = { ...art, colors: ['#ff0000', '#00ff00', '#0000ff'] }
    expect(removeStop(three, 1).colors).toEqual(['#ff0000', '#0000ff'])
    expect(removeStop(art, 0).colors).toEqual(art.colors)
  })
  it('ângulo inteiro entre 0 e 359 (360 vira 0)', () => {
    expect(withAngle(art, 90).angle).toBe(90)
    expect(withAngle(art, 360).angle).toBe(0)
    expect(withAngle(art, -10).angle).toBe(350)
    expect(withAngle(art, 12.6).angle).toBe(13)
  })
  it('os atalhos de direção são ângulos válidos', () => {
    expect(GRADIENT_ANGLES.map((d) => d.angle)).toEqual([0, 45, 90, 135, 180, 225, 270, 315])
  })
})

describe('sameArt', () => {
  it('não depende da ordem das chaves nem de colors vazio', () => {
    expect(sameArt({ preset: 'azul', image: '' }, { image: '', preset: 'azul', colors: [], angle: 0 })).toBe(true)
    expect(sameArt({ preset: 'azul', image: '' }, { preset: 'azul', image: '', colors: ['#ff0000'] })).toBe(false)
    expect(sameArt({ preset: '', image: '', colors: ['#ff0000', '#00ff00'], angle: 90 }, { preset: '', image: '', colors: ['#ff0000', '#00ff00'], angle: 45 })).toBe(false)
  })
})

describe('fillInk', () => {
  it('texto claro em cor escura e escuro em cor clara', () => {
    expect(fillInk(['#000000'])).toBe('light')
    expect(fillInk(['#ffffff'])).toBe('dark')
    expect(fillInk(['#ffeb3b', '#fff59d'])).toBe('dark')
  })
  it('no degradê, o lado que lê melhor no pior ponto', () => {
    expect(fillInk(['#000000', '#1f97e6'])).toBe('light')
  })
})
