import { describe, expect, it } from 'vitest'
import { channelItems, choiceItems, exactItem, memberItems, peopleItems, roleItems } from './optionSources'

describe('listas do formulário de comando', () => {
  it('membros com apelido e @; quem não tem @ fica de fora', () => {
    expect(
      memberItems([
        { user_id: 'u1', username: 'ana', display_name: 'Ana', nickname: 'Aninha', avatar_url: '/a' },
        { user_id: 'u2', username: 'bia', display_name: 'Bia' },
        { user_id: 'u3' }
      ] as never)
    ).toEqual([
      { value: 'u1', label: 'Aninha', detail: 'ana', avatarUrl: '/a' },
      { value: 'u2', label: 'Bia', detail: 'bia', avatarUrl: undefined }
    ])
  })
  it('pessoas da DM', () => {
    expect(peopleItems([{ id: 'u1', username: 'ana', display_name: '' }])).toEqual([
      { value: 'u1', label: 'ana', detail: 'ana', avatarUrl: undefined }
    ])
  })
  it('canais, e cargos sem o @everyone, com a cor', () => {
    expect(channelItems([{ id: 'c1', name: 'geral' }] as never)).toEqual([{ value: 'c1', label: 'geral' }])
    const roles = roleItems([
      { id: 'r1', name: 'Mod', color: 0xff0000 },
      { id: 'r0', name: '@everyone', color: null, is_default: true }
    ] as never)
    expect(roles).toEqual([{ value: 'r1', label: 'Mod', color: expect.stringMatching(/ff0000|255/i) }])
  })
  it('escolhas do bot', () => {
    expect(choiceItems([{ name: 'Fácil', value: 1 }])).toEqual([{ value: 1, label: 'Fácil' }])
  })
  it('nome digitado inteiro já vale como escolha, se for de um só', () => {
    const items = [{ value: 1, label: 'Ana' }, { value: 2, label: 'Bia' }, { value: 3, label: 'bia' }]
    expect(exactItem(items, 'ana ')?.value).toBe(1)
    expect(exactItem(items, 'bia')).toBeUndefined()
    expect(exactItem(items, '')).toBeUndefined()
  })
})
