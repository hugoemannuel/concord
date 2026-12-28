import { ART_PRESETS } from './artPresets'
import { artLook, resolveArt } from './serverArt'

const IMAGE = '/api/server-profile-images/x'
const azul = ART_PRESETS.find((p) => p.id === 'azul')?.css

describe('artLook', () => {
  it('a imagem ganha de tudo e vem da origem da API', () => {
    const look = artLook({ preset: 'azul', image: IMAGE, colors: ['#ff0000'] })
    expect(look.image).toMatch(/^https?:\/\/[^/]+\/api\/server-profile-images\/x$/)
    expect(look.gradient).toBeUndefined()
  })

  it('a animada: quadro parado onde nada se mexe', () => {
    const art = { preset: '', image: IMAGE, animated: true }
    expect(artLook(art, false).image).toMatch(/x\/static$/)
    expect(artLook(art).image).toMatch(/x$/)
  })

  it('cor livre ganha da paleta; cor estragada e id desconhecido caem na paleta', () => {
    expect(artLook({ preset: 'azul', image: '', colors: ['#ff0000', '#0000ff'], angle: 90 }).gradient).toBe('linear-gradient(90deg, #ff0000, #0000ff)')
    expect(artLook({ preset: 'azul', image: '', colors: ['red'] }).gradient).toBe(azul)
    expect(artLook({ preset: 'nada', image: '' }).gradient).toBe(ART_PRESETS[0].css)
  })

  it('endereço de fora não entra', () => {
    expect(artLook({ preset: '', image: 'https://fora/x.png' }).image).toBeUndefined()
  })
})

describe('resolveArt', () => {
  it('só há faixa com algo escolhido', () => {
    expect(resolveArt({ preset: '', image: '' })).toBeNull()
    expect(resolveArt(undefined)).toBeNull()
    expect(resolveArt({ preset: '', image: '', colors: ['#ff0000'] })).not.toBeNull()
  })
})
