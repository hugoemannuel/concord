import { contrastRatio } from '../../../shared/lib/contrast'
import { mix } from '../../appearance/lib/colorMath'
import { STARTERS } from '../../appearance/lib/starters'
import type { ServerTheme } from '../api/serverProfile'
import { serverBackdrop, veilFor } from './serverBackdrop'
import { serverThemeInput } from './serverThemeInput'

const mine = { background: '#1a1a1e', text: '#96979e', body: '#abacb2' }
const image = '/api/server-profile-images/01234567-89ab-cdef-0123-456789abcdef'
const theme = (over: Partial<ServerTheme> = {}): ServerTheme => ({ starter: '', image: '', dim: 0, ...over })
const lookOf = (over: Partial<ServerTheme>) => serverBackdrop(theme(over), mine)!

describe('serverBackdrop', () => {
  it('sem escolha do servidor não há fundo', () => {
    expect(serverBackdrop(undefined, mine)).toBeNull()
    expect(serverBackdrop(theme(), mine)).toBeNull()
  })

  it.each(STARTERS.map((s) => s.id))('%s: o texto da pessoa continua legível por cima', (starter) => {
    const input = serverThemeInput(theme({ starter }))!
    const stops = [input.background, ...(input.gradients.background?.colors ?? [])]
    for (const stop of stops) expect(contrastRatio(mine.text, mix(stop, mine.background, lookOf({ starter }).veil))).toBeGreaterThanOrEqual(4.5)
  })

  it('imagem: menos opacidade no servidor é menos imagem aqui, com o mínimo do computador', () => {
    const veil = (dim: number): number => lookOf({ image, dim }).veil
    expect(lookOf({ image, dim: 50 }).image).toContain(image)
    expect(veil(0)).toBe(veil(35))
    expect(veil(80)).toBeGreaterThan(veil(35))
    expect(veil(100)).toBe(1)
  })

  it('imagem de qualquer cor: canais e mensagens continuam legíveis', () => {
    const { veil } = lookOf({ image, dim: 35 })
    for (const pixel of ['#000000', '#ffffff']) expect(contrastRatio(mine.body, mix(pixel, mine.background, veil))).toBeGreaterThanOrEqual(4.5)
  })

  it('cores feitas à mão aparecem, e o texto da pessoa continua legível', () => {
    const custom = { colors: ['#102040', '#c02060'], angle: 90 }
    const look = lookOf({ starter: 'oceano', custom })
    expect(look.color).toBe('#102040')
    expect(look.gradient).toBe('linear-gradient(90deg, #102040, #c02060)')
    for (const stop of custom.colors) expect(contrastRatio(mine.text, mix(stop, mine.background, look.veil))).toBeGreaterThanOrEqual(4.5)
  })

  it('imagem com o desfoque e a posição escolhidos', () => {
    const look = lookOf({ image, dim: 50, custom: { blur: 8, position: 'top-left' } })
    expect(look).toMatchObject({ blur: 8, position: 'top-left' })
    expect(lookOf({ image, dim: 50 }).position).toBeUndefined()
  })

  it('borda e texto do servidor; sem escolher, valem os do tema da pessoa', () => {
    const look = lookOf({ custom: { border: '#ff8800', text: '#ffd0a0' } })
    expect(look).toMatchObject({ border: '#ff8800', text: '#ffd0a0' })
    expect(lookOf({ starter: 'oceano' })).toMatchObject({ border: undefined, text: undefined })
  })

  it('texto que sumiria no fundo é puxado até ficar legível', () => {
    const { text, veil, color } = lookOf({ custom: { colors: ['#102040'], text: '#101010' } })
    expect(contrastRatio(text!, mix(color, mine.background, veil))).toBeGreaterThanOrEqual(4.5)
  })

  it('sem como ficar legível, cobre tudo', () => {
    expect(veilFor(['#ffffff'], '#777777', '#808080')).toBe(1)
  })
})
