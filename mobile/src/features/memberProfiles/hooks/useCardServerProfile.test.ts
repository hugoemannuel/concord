import type { MemberProfile } from '../lib/memberProfile'
import { cardServerProfile } from './useCardServerProfile'

const own = { banner_color: '#16a34a' } as MemberProfile

describe('cardServerProfile', () => {
  it('sem perfil no servidor: mostra o global, com os dados do servidor', () => {
    expect(cardServerProfile('s1', undefined, false)).toEqual({ showingGlobal: false, cardServerId: 's1' })
  })

  it('com perfil no servidor: é ele que aparece e que vai ser copiado', () => {
    expect(cardServerProfile('s1', own, false)).toEqual({
      own,
      showingGlobal: false,
      cardServerId: 's1',
      shownServerId: 's1'
    })
  })

  it('olhando o global: o servidor sai do cartão e da cópia', () => {
    expect(cardServerProfile('s1', own, true)).toEqual({
      own,
      showingGlobal: true,
      cardServerId: undefined,
      shownServerId: undefined
    })
  })
})
