import { contrastRatio } from '../../../shared/lib/contrast'
import { mix } from '../../appearance/lib/colorMath'
import { STARTERS } from '../../appearance/lib/starters'
import { serverBackdrop, veilFor } from './serverBackdrop'
import { serverThemeInput } from './serverThemeInput'

const mine = { background: '#1a1a1e', text: '#96979e' }
const image = '/api/server-profile-images/01234567-89ab-cdef-0123-456789abcdef'

describe('serverBackdrop', () => {
  it('sem escolha do servidor não há fundo', () => {
    expect(serverThemeInput(undefined)).toBeNull()
    expect(serverThemeInput({ starter: '', image: '', dim: 0 })).toBeNull()
  })

  it.each(STARTERS.map((s) => s.id))('%s: o texto da pessoa continua legível por cima', (starter) => {
    const input = serverThemeInput({ starter, image: '', dim: 0 })!
    const look = serverBackdrop(input, mine)
    const stops = [input.background, ...(input.gradients.background?.colors ?? [])]
    for (const stop of stops) expect(contrastRatio(mine.text, mix(stop, mine.background, look.veil))).toBeGreaterThanOrEqual(4.5)
  })

  it('imagem: quanto mais o servidor escurece, menos véu precisa', () => {
    const look = (dim: number) => serverBackdrop(serverThemeInput({ starter: '', image, dim })!, mine)
    expect(look(0).image).toContain(image)
    expect(look(80).veil).toBeLessThan(look(0).veil)
  })

  it('sem como ficar legível, cobre tudo', () => {
    expect(veilFor(['#ffffff'], '#777777', '#808080')).toBe(1)
  })
})
