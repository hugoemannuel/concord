import type { MemberProfile } from './memberProfile'
import { authorNameStyle, serverNameStyle } from './serverNameStyle'

const mine = { font: 'sakura', effect: 'solid', colors: [] }
const there = { font: 'retro', effect: 'fire', colors: [] }

describe('estilo do nome num servidor', () => {
  it('o escolhido para o servidor ganha, mesmo com apelido', () => {
    expect(serverNameStyle({ user_id: 'u1', nickname: 'Aninha', name_style: mine, member_profile: { name_style: there } as MemberProfile })).toEqual({ nameStyle: there })
  })

  it('apelido não leva estilo; sem apelido, vale o da pessoa', () => {
    expect(serverNameStyle({ user_id: 'u1', nickname: 'Aninha', name_style: mine })).toEqual({ nameStyle: null })
    expect(serverNameStyle({ user_id: 'u1', nickname: '  ', name_style: mine })).toEqual({ userId: 'u1', nameStyle: mine })
  })

  it('na mensagem, o nome mostrado diferente do de exibição é um apelido', () => {
    const author = { id: 'u1', display_name: 'Ana', name_style: mine }
    expect(authorNameStyle(author, 'Ana', undefined)).toEqual({ userId: 'u1', nameStyle: mine })
    expect(authorNameStyle(author, 'Aninha', undefined)).toEqual({ nameStyle: null })
    expect(authorNameStyle(undefined, 'Ana', undefined)).toEqual({})
  })
})
