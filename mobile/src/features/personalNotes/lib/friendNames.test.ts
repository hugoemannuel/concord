import { friendName, nicknamesFrom, searchableName, withFriendNicknames } from './friendNames'

const ana = { id: 'ana', username: 'ana01', display_name: 'Ana Souza' }
const bia = { id: 'bia', username: 'bia', display_name: 'Bia' }

describe('apelido de amigo', () => {
  it('friendName: apelido, nome de exibição, @ e o padrão, nesta ordem', () => {
    expect(friendName(ana, { ana: 'Prima' })).toBe('Prima')
    expect(friendName(ana, { bia: 'Bibi' })).toBe('Ana Souza')
    expect(friendName({ ...ana, display_name: '' }, undefined)).toBe('ana01')
    expect(friendName({ id: 'x' }, {})).toBe('Usuário')
  })

  it('withFriendNicknames troca só quem tem apelido', () => {
    const list = withFriendNicknames([ana, bia], { ana: 'Prima' })
    expect(list.map((p) => p.display_name)).toEqual(['Prima', 'Bia'])
    expect(list[1]).toBe(bia)
  })

  it('searchableName junta o apelido, o nome de verdade e o @', () => {
    expect(searchableName(ana, { ana: 'Prima' })).toBe('Prima Ana Souza ana01')
    expect(searchableName(bia, undefined)).toBe('Bia bia')
  })

  it('nicknamesFrom mantém o mapa quando nada mudou', () => {
    const map = nicknamesFrom({}, [{ user_id: 'ana', nickname: 'Prima' }])
    expect(map).toEqual({ ana: 'Prima' })
    expect(nicknamesFrom(map, [{ user_id: 'ana', nickname: 'Prima' }])).toBe(map)
    expect(nicknamesFrom(map, [])).toEqual({})
  })
})
