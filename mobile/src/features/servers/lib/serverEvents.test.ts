import type { Server } from '../api/servers'
import type { ServerMember } from '../api/members'
import { handleServerEvent, removedMessage, type ServerEventDeps } from './serverEvents'

const deps = () => ({
  replaceServer: jest.fn(),
  upsertMember: jest.fn(),
  patchMember: jest.fn(),
  removeMember: jest.fn(),
  onLost: jest.fn()
}) satisfies ServerEventDeps

const member = { user_id: 'u2', display_name: 'Bia' } as ServerMember

describe('removedMessage', () => {
  it('expulso e banido avisam, com o nome do servidor se houver; sair por conta própria não', () => {
    expect(removedMessage('kick', 'Amigos')).toBe('Você foi expulso de “Amigos”.')
    expect(removedMessage('ban', undefined)).toBe('Você foi banido do servidor.')
    expect(removedMessage('leave', 'Amigos')).toBeNull()
    expect(removedMessage('', 'Amigos')).toBeNull()
  })
})

describe('handleServerEvent', () => {
  it('server:update troca o servidor na lista', () => {
    const d = deps()
    const server = { id: 's1', name: 'Novo' } as Server
    handleServerEvent({ type: 'server:update', payload: { server_id: 's1', server } }, d)
    expect(d.replaceServer).toHaveBeenCalledWith(server)
  })

  it('server:removed e server:delete tiram o servidor, com o motivo', () => {
    const d = deps()
    handleServerEvent({ type: 'server:removed', payload: { server_id: 's1', reason: 'kick' } }, d)
    handleServerEvent({ type: 'server:delete', payload: { server_id: 's2' } }, d)
    expect(d.onLost.mock.calls).toEqual([['s1', 'kick'], ['s2', '']])
  })

  it('membro que entra, muda, troca de apelido ou sai atualiza a lista de membros', () => {
    const d = deps()
    handleServerEvent({ type: 'server:member:join', payload: { server_id: 's1', member } }, d)
    handleServerEvent({ type: 'server:member:update', payload: { server_id: 's1', member } }, d)
    handleServerEvent({ type: 'server:member:nickname', payload: { server_id: 's1', user_id: 'u2', nickname: null } }, d)
    handleServerEvent({ type: 'server:member:leave', payload: { server_id: 's1', user_id: 'u2' } }, d)
    expect(d.upsertMember).toHaveBeenCalledTimes(2)
    expect(d.patchMember).toHaveBeenCalledWith('s1', 'u2', { nickname: null })
    expect(d.removeMember).toHaveBeenCalledWith('s1', 'u2')
  })

  it('evento de outro assunto ou sem servidor não faz nada', () => {
    const d = deps()
    handleServerEvent({ type: 'message:create', payload: { server_id: 's1' } }, d)
    handleServerEvent({ type: 'server:removed', payload: null }, d)
    Object.values(d).forEach((fn) => expect(fn).not.toHaveBeenCalled())
  })
})
