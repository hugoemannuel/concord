import { castigoEffectsLabel, durationLabel } from './castigoLabels'

describe('castigoLabels', () => {
  it('duração conhecida e em minutos', () => {
    expect([durationLabel(3600), durationLabel(600), durationLabel(120)]).toEqual(['1 hora', '10 min', '2 min'])
  })
  it('efeitos em português, ignorando o desconhecido', () => {
    expect(castigoEffectsLabel('speak,listen,x')).toBe('Falar, Escutar')
  })
})
