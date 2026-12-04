import { safeEmbedColor, youtubeWatchUrl } from './embedView'

describe('safeEmbedColor', () => {
  it('aceita só #rgb e #rrggbb', () => {
    expect(safeEmbedColor('#e0218a')).toBe('#e0218a')
    expect(safeEmbedColor('#FFF')).toBe('#FFF')
    expect(safeEmbedColor('red')).toBeNull()
    expect(safeEmbedColor('#fff;background:url(x)')).toBeNull()
    expect(safeEmbedColor(undefined)).toBeNull()
  })
})

describe('youtubeWatchUrl', () => {
  it('abre o vídeo no YouTube (app ou navegador)', () => {
    expect(youtubeWatchUrl('dQw4w9WgXcQ')).toBe('https://www.youtube.com/watch?v=dQw4w9WgXcQ')
  })
  it('id fora da forma do YouTube não vira player', () => {
    expect(youtubeWatchUrl('curto')).toBeNull()
    expect(youtubeWatchUrl('dQw4w9WgXc"/')).toBeNull()
    expect(youtubeWatchUrl(undefined)).toBeNull()
  })
})

