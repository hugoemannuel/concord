import { isPlayerUrl, safeEmbedColor, youtubeEmbedSrc } from './embedView'

describe('safeEmbedColor', () => {
  it('aceita só #rgb e #rrggbb', () => {
    expect(safeEmbedColor('#e0218a')).toBe('#e0218a')
    expect(safeEmbedColor('#FFF')).toBe('#FFF')
    expect(safeEmbedColor('red')).toBeNull()
    expect(safeEmbedColor('#fff;background:url(x)')).toBeNull()
    expect(safeEmbedColor(undefined)).toBeNull()
  })
})

describe('player do YouTube', () => {
  it('monta o player do youtube-nocookie tocando', () => {
    expect(youtubeEmbedSrc('dQw4w9WgXcQ')).toBe('https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ?autoplay=1')
  })
  it('só o player abre dentro da conversa', () => {
    expect(isPlayerUrl('https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ?autoplay=1')).toBe(true)
    expect(isPlayerUrl('https://www.youtube.com/watch?v=dQw4w9WgXcQ')).toBe(false)
  })
  it('id fora da forma do YouTube não vira player', () => {
    expect(youtubeEmbedSrc('curto')).toBeNull()
    expect(youtubeEmbedSrc('dQw4w9WgXc"/')).toBeNull()
    expect(youtubeEmbedSrc(undefined)).toBeNull()
  })
})

