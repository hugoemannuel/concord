import { badgeArt } from './badgeArt'
import { BADGE_ART } from './badgeArtMap'

describe('badgeArt', () => {
  it('acha a arte da categoria e do tier; tier 0 usa o primeiro', () => {
    expect(badgeArt('amigos', 1)).toBeDefined()
    expect(badgeArt('amigos', 0)).toBe(badgeArt('amigos', 1))
  })
  it('o Padrinho do Nome tem arte', () => {
    expect(badgeArt('batismo', 1)).toBeDefined()
  })
  it('o Coração da Salinha tem arte', () => {
    expect(badgeArt('coracao', 1)).toBeDefined()
  })
  it('os Presentes de Natal têm arte nos cinco níveis', () => {
    for (let tier = 1; tier <= 5; tier++) expect(badgeArt('presentes', tier)).toBeDefined()
  })
  it('categoria desconhecida não tem arte', () => {
    expect(badgeArt('nao-existe', 1)).toBeUndefined()
  })
  it('o mapa tem as artes copiadas do desktop', () => {
    expect(Object.keys(BADGE_ART).length).toBeGreaterThan(100)
  })
})
