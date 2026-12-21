import { describe, expect, it } from 'vitest'
import { friendName, friendsChanged, nicknamesFrom } from './friendNames'

const ana = { id: 'ana', username: 'ana01', display_name: 'Ana Souza' }

describe('friendName', () => {
  it('apelido, nome de exibição, @ e o padrão, nesta ordem', () => {
    expect(friendName(ana, { ana: 'Prima' })).toBe('Prima')
    expect(friendName(ana, { bia: 'Bibi' })).toBe('Ana Souza')
    expect(friendName({ ...ana, display_name: '' }, undefined)).toBe('ana01')
    expect(friendName({ id: 'x' }, {})).toBe('Usuário')
  })
})

describe('nicknamesFrom', () => {
  it('monta o mapa e mantém o objeto quando nada mudou', () => {
    const list = [{ user_id: 'ana', nickname: 'Prima' }]
    const map = nicknamesFrom({}, list)
    expect(map).toEqual({ ana: 'Prima' })
    expect(nicknamesFrom(map, list)).toBe(map)
    expect(nicknamesFrom(map, [{ user_id: 'ana', nickname: 'Mana' }])).toEqual({ ana: 'Mana' })
    expect(nicknamesFrom(map, [{ user_id: 'bia', nickname: 'Bibi' }])).toEqual({ bia: 'Bibi' })
    expect(nicknamesFrom(map, [])).toEqual({})
  })
})

describe('friendsChanged', () => {
  it('só quando alguém entra ou sai', () => {
    const list = [{ id: 'a' }, { id: 'b' }]
    expect(friendsChanged(list, list)).toBe(false)
    expect(friendsChanged(list, [{ id: 'b' }, { id: 'a' }])).toBe(false)
    expect(friendsChanged(list, [{ id: 'a' }])).toBe(true)
    expect(friendsChanged(list, [{ id: 'a' }, { id: 'c' }])).toBe(true)
  })
})
