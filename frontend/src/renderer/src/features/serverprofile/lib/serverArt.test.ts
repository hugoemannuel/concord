import { describe, expect, it } from 'vitest'
import { ART_PRESETS, artBackground, resolveArt } from './serverArt'

describe('artBackground', () => {
  it('a imagem ganha do degradê e vem da origem da API', () => {
    const css = artBackground({ preset: 'azul', image: '/api/server-profile-images/x' }, 'http://host/api')
    expect(css.backgroundImage).toBe('url("http://host/api/server-profile-images/x")')
    expect(css.backgroundSize).toBe('cover')
  })

  it('no navegador a imagem fica na mesma origem', () => {
    const css = artBackground({ preset: '', image: '/api/server-profile-images/x' }, '/api')
    expect(css.backgroundImage).toBe('url("/api/server-profile-images/x")')
  })

  it('a animada fica no quadro parado até pedirem para mexer', () => {
    const art = { preset: '', image: '/api/server-profile-images/x', animated: true }
    expect(artBackground(art, '/api').backgroundImage).toBe('url("/api/server-profile-images/x/static")')
    expect(artBackground(art, 'http://host/api', true).backgroundImage).toBe(
      'url("http://host/api/server-profile-images/x"), url("http://host/api/server-profile-images/x/static")'
    )
    // Imagem que não anima não tem quadro à parte.
    expect(artBackground({ ...art, animated: false }, '/api', true).backgroundImage).toBe('url("/api/server-profile-images/x")')
  })

  it('o degradê vem da paleta; desconhecido cai no padrão', () => {
    const azul = ART_PRESETS.find((p) => p.id === 'azul')
    expect(artBackground({ preset: 'azul', image: '' }, '/api').backgroundImage).toBe(azul?.css)
    expect(artBackground({ preset: 'url(evil)', image: '' }, '/api').backgroundImage).toBe(ART_PRESETS[0].css)
  })

  it('não deixa uma URL escapar do url() do CSS', () => {
    const css = artBackground({ preset: '', image: '/api/server-profile-images/x");color:red' }, '/api')
    expect(css.backgroundImage).toBe(ART_PRESETS[0].css)
  })
})

describe('artBackground com cor livre', () => {
  it('a cor livre ganha da paleta (que é só a reserva das versões antigas)', () => {
    const css = artBackground({ preset: 'azul', image: '', colors: ['#ff0000', '#0000ff'], angle: 90 }, '/api')
    expect(css.backgroundImage).toBe('linear-gradient(90deg, #ff0000, #0000ff)')
  })
  it('a imagem ganha da cor livre', () => {
    const css = artBackground({ preset: '', image: '/api/server-profile-images/x', colors: ['#ff0000'] }, '/api')
    expect(css.backgroundImage).toBe('url("/api/server-profile-images/x")')
  })
  it('cor estragada cai na paleta', () => {
    const azul = ART_PRESETS.find((p) => p.id === 'azul')
    expect(artBackground({ preset: 'azul', image: '', colors: ['red'] }, '/api').backgroundImage).toBe(azul?.css)
  })
})

describe('resolveArt', () => {
  it('só com cor livre também há', () => {
    expect(resolveArt({ preset: '', image: '', colors: ['#ff0000'] })).not.toBeNull()
  })
  it('sem nada escolhido não há faixa', () => {
    expect(resolveArt({ preset: '', image: '' })).toBeNull()
    expect(resolveArt(undefined)).toBeNull()
  })
  it('com degradê ou imagem, há', () => {
    expect(resolveArt({ preset: 'azul', image: '' })).toEqual({ preset: 'azul', image: '' })
    expect(resolveArt({ preset: '', image: '/x' })).toEqual({ preset: '', image: '/x' })
  })
})
