import { describe, expect, it } from 'vitest'
import { luminance } from '../../appearance/lib/colorMath'
import { STARTERS } from '../../appearance/lib/starters'
import { serverThemeInput } from './serverThemeInput'

describe('serverThemeInput', () => {
  it('sem ponto de partida nem imagem, sem fundo', () => {
    expect(serverThemeInput({ starter: '', image: '', dim: 50 })).toBeNull()
    expect(serverThemeInput(undefined)).toBeNull()
  })
  it('o ponto de partida do app', () => {
    const input = serverThemeInput({ starter: 'oceano', image: '', dim: 50 })
    expect(input?.accent).toBe(STARTERS.find((s) => s.id === 'oceano')?.input.accent)
    expect(input?.image).toBe('')
  })
  it('a imagem por cima do tema escuro, com o escurecimento escolhido', () => {
    const input = serverThemeInput({ starter: '', image: '/api/server-profile-images/x', dim: 70 })
    expect(input?.image).toBe('/api/server-profile-images/x')
    expect(input?.imageDim).toBe(70)
    expect(input?.background).toBe('#1a1a1e')
  })
  it('ponto de partida que este app não conhece, sem imagem: sem fundo', () => {
    expect(serverThemeInput({ starter: 'de-uma-versao-nova', image: '', dim: 50 })).toBeNull()
  })

  it('só uma cor feita à mão já é um fundo', () => {
    expect(serverThemeInput({ starter: '', image: '', dim: 50, custom: { text: '#ffcc00' } })?.text).toBe('#ffcc00')
    expect(serverThemeInput({ starter: '', image: '', dim: 50, custom: { blur: 5, position: 'top' } })).toBeNull()
  })

  it('a cor do fundo entra no lugar da do fundo pronto, sem o brilho e o vidro dele', () => {
    const input = serverThemeInput({ starter: 'carmesim', image: '', dim: 50, custom: { colors: ['#102040'] } })!
    expect(input).toMatchObject({ background: '#102040', glow: '', glass: 0 })
    expect(input.gradients.background).toBeUndefined()
    // O destaque continua o do fundo pronto.
    expect(input.accent).toBe('#dc2626')
    expect(input.gradients.accent).toBeDefined()
    // Barra lateral e cartões acompanham a cor.
    expect(luminance(input.sidebar)).toBeLessThan(luminance(input.background))
    expect(luminance(input.card)).toBeGreaterThan(luminance(input.background))
  })

  it('degradê: as cores e a direção, também na barra lateral', () => {
    const input = serverThemeInput({ starter: '', image: '', dim: 50, custom: { colors: ['#102040', '#401020'], angle: 90 } })!
    expect(input.gradients.background).toEqual({ type: 'linear', angle: 90, colors: ['#401020'] })
    expect(input.gradients.sidebar).toMatchObject({ type: 'linear', angle: 90 })
  })

  it('fundo claro à mão sobre um pronto escuro: o texto vira escuro', () => {
    const input = serverThemeInput({ starter: 'oceano', image: '', dim: 50, custom: { colors: ['#ffffff'] } })!
    expect(luminance(input.text)).toBeLessThan(0.05)
  })

  it('borda e texto à mão ganham dos do fundo pronto', () => {
    const input = serverThemeInput({ starter: 'grafite', image: '', dim: 50, custom: { border: '#00FF00', text: '#ffeedd' } })!
    expect(input).toMatchObject({ border: '#00ff00', text: '#ffeedd' })
  })

  it('a imagem com o desfoque e a posição', () => {
    const image = '/api/server-profile-images/x'
    expect(serverThemeInput({ starter: '', image, dim: 50, custom: { blur: 8, position: 'top' } })).toMatchObject({
      imageBlur: 8,
      imagePosition: 'top'
    })
    expect(serverThemeInput({ starter: '', image, dim: 50, custom: { blur: 900 } })?.imageBlur).toBe(20)
  })

  it('cor estranha vinda de fora é ignorada, sem derrubar o app', () => {
    const custom = { colors: ['red;}'], border: 'url(x)', text: 'nada' }
    expect(serverThemeInput({ starter: '', image: '', dim: 50, custom })).toBeNull()
  })
})
