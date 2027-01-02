import { describe, expect, it } from 'vitest'
import {
  MINI_DEFAULT_WIDTH,
  MINI_MIN_WIDTH,
  miniGrip,
  miniSize,
  miniWidth,
  miniWidthRange,
  resizeMini
} from './miniPlayerSize'

const wide = { width: 1280, height: 800, top: 32 }

describe('miniWidth', () => {
  it('sem escolha, o tamanho de sempre; guardado, o guardado', () => {
    expect(miniWidth(null, wide)).toBe(MINI_DEFAULT_WIDTH)
    expect(miniWidth(500, wide)).toBe(500)
  })
  it('sempre cabe na janela, na largura e na altura', () => {
    const { width, height } = miniSize(miniWidth(9999, wide))
    expect(width).toBeLessThan(wide.width)
    expect(height).toBeLessThan(wide.height - wide.top)
    expect(miniWidth(1, wide)).toBe(MINI_MIN_WIDTH)
  })
  it('em tela de celular ignora a escolha', () => {
    expect(miniWidth(700, { width: 360, height: 740, top: 0 })).toBe(MINI_DEFAULT_WIDTH)
  })
})

describe('miniGrip', () => {
  const size = miniSize(288)
  it('a alça fica no canto virado para o meio da janela', () => {
    expect(miniGrip({ right: 16, bottom: 96 }, size, wide)).toEqual({ left: true, top: true })
    expect(miniGrip({ right: 960, bottom: 560 }, size, wide)).toEqual({ left: false, top: false })
  })
})

describe('resizeMini', () => {
  const start = { width: 288, offset: { right: 16, bottom: 96 } }
  it('puxar para o meio aumenta na proporção, com o canto oposto parado', () => {
    const next = resizeMini(start, { left: true, top: true }, { x: -160, y: -90 }, wide)
    expect(next.width).toBe(448)
    expect(next.offset).toEqual(start.offset)
  })
  it('do lado esquerdo do alto: cresce para a direita e para baixo', () => {
    const at = { width: 288, offset: { right: 976, bottom: 590 } }
    const next = resizeMini(at, { left: false, top: false }, { x: 160, y: 90 }, wide)
    expect(next.width).toBe(448)
    expect(next.offset).toEqual({ right: 816, bottom: 500 })
  })
  it('empurrar de volta diminui até o mínimo', () => {
    const next = resizeMini(start, { left: true, top: true }, { x: 900, y: 500 }, wide)
    expect(next.width).toBe(miniWidthRange(wide).min)
  })
})
