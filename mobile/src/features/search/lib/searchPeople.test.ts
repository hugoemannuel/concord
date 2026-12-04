import { textChannels, usersFromMembers, usersFromPeople } from './searchPeople'

describe('searchPeople', () => {
  it('membros com username viram opções; apelido vai junto', () => {
    expect(usersFromMembers([{ user_id: 'u1', username: 'ana', display_name: 'Ana', nickname: 'Aninha' }, { user_id: 'u2' }])).toEqual([
      { id: 'u1', username: 'ana', displayName: 'Ana', nickname: 'Aninha', avatarUrl: undefined }
    ])
    expect(usersFromMembers([{ user_id: 'u3', username: 'bia' }])[0].displayName).toBe('bia')
  })

  it('participantes da conversa e só os canais de texto', () => {
    expect(usersFromPeople([{ id: 'u1', username: 'ana', display_name: '' }])[0]).toEqual({ id: 'u1', username: 'ana', displayName: 'ana', avatarUrl: undefined })
    const ch = (id: string, type: 'text' | 'voice') => ({ id, server_id: 's', name: id, type, created_by: 'x', created_at: '', updated_at: '' })
    expect(textChannels([ch('geral', 'text'), ch('voz', 'voice')])).toEqual([{ id: 'geral', name: 'geral' }])
  })
})
