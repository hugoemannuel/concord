import { resolveReactionPeople } from './reactionPeople'

const ana = { username: 'ana', display_name: 'Ana', avatar_url: '/a.png' }

describe('resolveReactionPeople', () => {
  it('na ordem de quem reagiu, com o apelido do servidor na frente', () => {
    const { people, missing } = resolveReactionPeople(['b', 'a', 'a'], { lists: [{ a: ana, b: { username: 'bia' } }], nicknames: { b: 'Bibi' } })
    expect(people.map((p) => p.name)).toEqual(['Bibi', 'Ana'])
    expect(missing).toEqual([])
  })

  it('vale a fonte mais nova: quem tirou a foto não volta com a antiga', () => {
    const { people } = resolveReactionPeople(['a'], { lists: [{ a: { ...ana, avatar_url: null } }, { a: ana }] })
    expect(people).toEqual([{ id: 'a', name: 'Ana', avatarUrl: null }])
  })

  it('ninguém conhece: "Usuário" até o perfil chegar', () => {
    expect(resolveReactionPeople(['x'], { lists: [{}] })).toEqual({ people: [{ id: 'x', name: 'Usuário', avatarUrl: null }], missing: ['x'] })
  })
})
