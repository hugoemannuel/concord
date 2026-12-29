import { canCall, canMessage, friendButtonOf, isStranger, relationOf } from './relationship'

const lists = {
  friends: [{ id: 'f1', username: 'bia', display_name: 'Bia' }],
  pending: [
    { user_id: 'in1', username: 'caio', display_name: 'Caio', direction: 'incoming' as const, created_at: '' },
    { user_id: 'out1', username: 'davi', display_name: 'Davi', direction: 'outgoing' as const, created_at: '' }
  ],
  blocked: [{ id: 'b1', username: 'eva', display_name: 'Eva' }]
}

describe('relationship', () => {
  it('acha o vínculo de amizade pelas listas de amigos', () => {
    expect(relationOf('f1', lists)).toBe('friend')
    expect(relationOf('in1', lists)).toBe('incoming')
    expect(relationOf('out1', lists)).toBe('outgoing')
    expect(relationOf('b1', lists)).toBe('blocked')
    expect(relationOf('x', lists)).toBe('none')
  })

  it('botão de amizade igual ao do cartão do desktop', () => {
    expect(friendButtonOf('none', true)).toEqual({ label: 'Adicionar amigo', incoming: false, pending: false })
    expect(friendButtonOf('incoming', true)).toEqual({ label: 'Aceitar pedido', incoming: true, pending: false })
    expect(friendButtonOf('outgoing', true)).toEqual({ label: 'Pedido enviado', incoming: false, pending: true })
    expect(friendButtonOf('friend', true)).toBeNull()
    expect(friendButtonOf('blocked', true)).toBeNull()
    expect(friendButtonOf('none', false)).toBeNull()
  })

  it('sem vínculo nenhum (aberto pelo ranking) é estranho', () => {
    expect(isStranger('none')).toBe(true)
    expect(isStranger('shared_server')).toBe(false)
    expect(isStranger('official_server')).toBe(false)
    expect(isStranger(undefined)).toBe(false)
  })

  it('só o servidor oficial em comum: mensagem direta só depois da amizade', () => {
    expect(canMessage('official_server', 'none')).toBe(false)
    expect(canMessage('official_server', 'outgoing')).toBe(false)
    expect(canMessage('official_server', 'friend')).toBe(true)
    expect(canMessage('shared_server', 'none')).toBe(true)
    expect(canMessage(undefined, 'none')).toBe(true)
  })

  it('o dono do servidor oficial recebe mensagem de qualquer pessoa, mas ligação só de amigos', () => {
    expect(canMessage('official_owner', 'none')).toBe(true)
    expect(canCall('official_owner', 'none')).toBe(false)
    expect(canCall('official_owner', 'friend')).toBe(true)
    expect(canCall('shared_server', 'none')).toBe(true)
    expect(canCall('official_server', 'none')).toBe(false)
  })
})
