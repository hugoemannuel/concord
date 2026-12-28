import { buildPalette } from './palette'
import { STARTERS } from './starters'
import { themeExtrasOf } from './themeExtras'
import { withDefaults, type ThemeInput } from './themeInput'

const base = withDefaults({ accent: '#5865f2', background: '#1a1a1e', sidebar: '#121214', card: '#242429', text: '#efeff1', glow: '' })
const extras = (over: Partial<ThemeInput> = {}) => {
  const input = { ...base, ...over }
  return themeExtrasOf(input, buildPalette(input))
}
const IMAGE = '/api/app-theme-images/0f8fad5b-d9cb-469f-a165-70867728950e'

describe('o que o tema próprio tem além das cores', () => {
  it('tema liso: painéis opacos, sem degradê e sem arte atrás', () => {
    const e = extras()
    expect(e.chat).toEqual({ color: '#1a1a1e', gradient: undefined })
    expect([e.surface, e.brand, e.art]).toEqual([undefined, undefined, undefined])
  })

  it('degradê: no painel quando ele é opaco; na arte de trás quando há vidro', () => {
    const gradients = { background: { type: 'linear' as const, angle: 90, colors: ['#223344'] }, accent: { type: 'radial' as const, angle: 0, colors: ['#4752c4'] } }
    expect(extras({ gradients }).chat.gradient).toMatch(/^linear-gradient\(90deg, #1a1a1e, #223344\)$/)
    expect(extras({ gradients }).brand).toMatch(/^radial-gradient/)
    const glass = extras({ gradients, glass: 60 })
    expect(glass.chat.gradient).toBeUndefined()
    expect(glass.chat.color).toMatch(/^rgba\(/)
    expect(glass.art?.gradient).toMatch(/^linear-gradient/)
  })

  it('imagem leva o véu que garante a leitura; caminho de fora não entra', () => {
    expect(extras({ image: IMAGE, imageDim: 0, imageBlur: 4 }).art?.image).toEqual({ path: IMAGE, blur: 4, veil: 'rgba(0, 0, 0, 0.35)' })
    expect(extras({ image: 'https://outro.co/a.png' }).art?.image).toBeUndefined()
  })

  it('brilho pela intensidade e efeito com os ajustes dele', () => {
    const art = extras({ glow: '#7c3aed', glowStrength: 50, effect: 'snow', effectSpeed: 70 }).art
    expect(art?.glow?.colors).toHaveLength(4)
    expect(art?.glow?.opacity).toBeCloseTo(0.4)
    expect(art?.effect).toMatchObject({ effect: 'snow', effectSpeed: 70, effectArea: 'full' })
  })

  it('cabe no armazenamento seguro (2 KB) até no tema mais cheio', () => {
    for (const { input } of STARTERS) {
      const full = { ...input, glass: 80, glow: '#7c3aed', effect: 'snow', image: IMAGE }
      expect(JSON.stringify(themeExtrasOf(full, buildPalette(full))).length).toBeLessThan(2048)
    }
  })
})
