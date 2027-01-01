import { describe, expect, it } from 'vitest'
import { fitText, fontPx, newText, readableOn, textBox, textLines, writtenText } from './texts'

const image = { width: 1000, height: 500 }
const view = { x: 500, y: 0, w: 500, h: 500 }
const crop = { x: 0.5, y: 0, w: 0.5, h: 1 }
const fresh = newText(crop, view, image, { color: '#ffffff', filled: true })

describe('textos da foto', () => {
  it('quebra a frase comprida por palavra e respeita o Enter', () => {
    expect(textLines('oi')).toEqual(['oi'])
    expect(textLines('a foto da praia que a gente tirou ontem')).toEqual(['a foto da praia que a', 'gente tirou ontem'])
    expect(textLines('um\n\ndois')).toEqual(['um', '', 'dois'])
    expect(textLines('x'.repeat(40))).toEqual(['x'.repeat(40)])
  })

  it('o texto novo nasce no meio do pedaço à vista, com tamanho relativo a ele', () => {
    expect(fresh).toMatchObject({ x: 0.75, y: 0.5, size: 0.04, angle: 0, text: '', filled: true })
    expect(fontPx(fresh, image)).toBe(40)
  })

  it('a caixa tem folga; o que não cabe encolhe', () => {
    const box = textBox({ width: 100, height: 50 }, 40)
    expect(box).toEqual({ width: 136, height: 66 })
    expect(fitText(fresh, box, view)).toBe(fresh)
    expect(fitText(fresh, { width: 920, height: 50 }, view).size).toBeCloseTo(0.02)
  })

  it('letra preta em fundo claro, branca em fundo escuro', () => {
    expect(readableOn('#ffffff')).toBe('#000000')
    expect(readableOn('#eab308')).toBe('#000000')
    expect(readableOn('#ef4444')).toBe('#ffffff')
    expect(readableOn('#000000')).toBe('#ffffff')
  })

  it('ao fechar o campo entra sem espaço sobrando e cabendo na largura; vazio não entra', () => {
    const measure = (): { width: number; height: number } => ({ width: 920, height: 50 })
    const written = writtenText({ ...fresh, text: ' oi ' }, measure, view)!
    expect(written.text).toBe('oi')
    expect(written.size).toBeCloseTo(0.02)
    expect(writtenText({ ...fresh, text: ' \n ' }, measure, view)).toBeNull()
  })
})
