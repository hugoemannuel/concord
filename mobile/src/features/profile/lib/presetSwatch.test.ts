import { presetSwatch } from './presetSwatch'
import { resolveProfileTheme } from './profileTheme'

const swatch = (theme: Parameters<typeof resolveProfileTheme>[0]) => presetSwatch(resolveProfileTheme(theme))

describe('presetSwatch', () => {
  it('degradê e borda em degradê saem com as cores e a direção do tema', () => {
    const got = swatch({ background: 'gradient', background_colors: ['#111111', '#222222'], background_angle: 90, border: 'gradient', border_colors: ['#aa0000', '#00aa00'], border_width: 4 })
    expect(got.inner).toMatchObject({ backgroundImage: 'linear-gradient(90deg, #111111, #222222)' })
    expect(got.outer).toMatchObject({ padding: 4, backgroundImage: 'linear-gradient(135deg, #aa0000, #00aa00)' })
  })

  it('cor sólida sem borda: um contorno fino para a miniatura não sumir no fundo', () => {
    const got = swatch({ background: 'solid', background_colors: ['#123456'] })
    expect(got.inner).toEqual({ backgroundColor: '#123456' })
    expect(got.outer.padding).toBe(1)
  })

  it('orgulho: faixas duras', () => {
    expect((swatch({ background: 'pride' }).inner as { backgroundImage: string }).backgroundImage).toContain('0%')
  })
})
