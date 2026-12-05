import { levelUpBanner, milestoneFor } from './levelUpBanner'

describe('milestoneFor', () => {
  it('o maior nível redondo cruzado, com o nome da cena do desktop', () => {
    expect(milestoneFor(20, 19)).toEqual({ level: 20, title: 'Onda dourada', durationMs: 2600 })
    expect(milestoneFor(23, 18)).toEqual({ level: 20, title: 'Onda dourada', durationMs: 2600 })
    expect(milestoneFor(100, 99)).toEqual({ level: 100, title: 'Lendário', durationMs: 8000 })
    expect(milestoneFor(200, 199)?.title).toBe('Lendário')
  })

  it('sem marco cruzado, nada', () => {
    expect(milestoneFor(41, 40)).toBeNull()
    expect(milestoneFor(9, 8)).toBeNull()
  })
})

describe('levelUpBanner', () => {
  it('nível comum: "Você subiu de nível!" com a faixa e seta para cima', () => {
    expect(levelUpBanner(41, 40)).toEqual({
      headline: 'Você subiu de nível!',
      detail: 'Faixa Safira',
      icon: 'arrow-up',
      tierReveal: null,
      color: '#60a5fa',
      durationMs: 4000
    })
  })

  it('marco: título do marco, troféu e fica até a cena acabar', () => {
    const b = levelUpBanner(50, 49)
    expect(b.headline).toBe('Marco 50 alcançado!')
    expect(b.detail).toBe('Faixa Ametista · Cristais de ametista')
    expect(b.icon).toBe('trophy')
    expect(b.tierReveal).toBe('Ametista')
    expect(b.durationMs).toBe(5500)
  })

  it('faixa nova aparece só quando muda de faixa; 100+ é a estrela do lendário', () => {
    expect(levelUpBanner(30, 29).tierReveal).toBe('Esmeralda')
    expect(levelUpBanner(31, 30).tierReveal).toBeNull()
    expect(levelUpBanner(101, 100).icon).toBe('star')
  })
})

describe('levelUpBanner de outra pessoa', () => {
  it('com o nome, com e sem marco (como no desktop)', () => {
    expect(levelUpBanner(23, 22, 'Ana').headline).toBe('Ana está no nível 23')
    expect(levelUpBanner(50, 49, 'Ana').headline).toBe('Ana chegou ao marco 50')
    expect(levelUpBanner(7, 6, '').headline).toBe('Essa pessoa está no nível 7')
  })
})
