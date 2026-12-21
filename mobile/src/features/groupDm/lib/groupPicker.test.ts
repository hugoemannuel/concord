import { filterAvailableFriends, freeSlots, groupSubmitLabel, slotsHint, toggleSelected } from './groupPicker'

const f = (id: string, username: string, display_name = username) => ({ id, username, display_name })

describe('groupPicker', () => {
  it('tira quem já está no grupo e busca por usuário ou nome, sem acento', () => {
    const friends = [f('1', 'ana', 'Ana Júlia'), f('2', 'bia'), f('3', 'caio')]
    expect(filterAvailableFriends(friends, ['2'], '').map((x) => x.id)).toEqual(['1', '3'])
    expect(filterAvailableFriends(friends, [], 'julia').map((x) => x.id)).toEqual(['1'])
  })

  it('vagas: até 25 pessoas contando você', () => {
    expect(freeSlots(0, 0)).toBe(24)
    expect(freeSlots(4, 2)).toBe(19)
  })

  it('sem vaga não marca mais ninguém; desmarcar sempre pode', () => {
    expect(toggleSelected(['a'], 'b', 0)).toEqual(['a'])
    expect(toggleSelected(['a'], 'a', 0)).toEqual([])
    expect(toggleSelected([], 'a', 1)).toEqual(['a'])
  })

  it('textos', () => {
    expect(slotsHint(1)).toBe('Você pode adicionar mais 1 amigo.')
    expect(slotsHint(3)).toBe('Você pode adicionar mais 3 amigos.')
    expect(slotsHint(0)).toBe('Este grupo já está cheio.')
    expect(groupSubmitLabel(undefined, 1)).toBe('Criar DM')
    expect(groupSubmitLabel(undefined, 2)).toBe('Criar grupo')
    expect(groupSubmitLabel('g', 2)).toBe('Adicionar')
  })
})

it('busca o amigo pelo apelido que dei, sem perder o nome de verdade', () => {
  const friends = [f('1', 'ana', 'Ana Júlia'), f('2', 'bia')]
  for (const query of ['prima', 'julia']) expect(filterAvailableFriends(friends, [], query, { 1: 'Prima' }).map((x) => x.id)).toEqual(['1'])
})
