import { describe, expect, it } from 'vitest'
import { levelUpIdentity } from './levelUpIdentity'

describe('levelUpIdentity', () => {
  const mine = { name: 'Salinha', icon_url: '/i.png' }
  it('servidor seu: nome e ícone da lista', () => {
    expect(levelUpIdentity({}, mine)).toEqual({ name: 'Salinha', iconUrl: '/i.png' })
  })
  it('do rank: o que veio na animação vale mais, inclusive "sem ícone"', () => {
    expect(levelUpIdentity({ name: 'BH RX', iconUrl: null }, mine)).toEqual({ name: 'BH RX', iconUrl: undefined })
    expect(levelUpIdentity({ name: 'BH RX', iconUrl: '/bh.gif' }, undefined)).toEqual({ name: 'BH RX', iconUrl: '/bh.gif' })
  })
  it('sem nada: "Servidor"', () => {
    expect(levelUpIdentity({}, undefined)).toEqual({ name: 'Servidor', iconUrl: undefined })
  })
})
