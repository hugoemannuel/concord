import { ApiError } from '../../../shared/api/client'
import type { QuickReplyInput } from './quickReply'
import { abandonQuickReply, sendQuickReply, type QuickReplyDeps } from './quickReplySend'

let seq = 0
// Cada teste usa um identificador novo: a deduplicação guarda os já enviados.
const input = (data: Record<string, unknown>, text = 'oi'): QuickReplyInput => ({ identifier: `n${++seq}`, text, data })

function fakeDeps(): jest.Mocked<QuickReplyDeps> {
  return {
    sendConversation: jest.fn().mockResolvedValue({ id: 'm-novo' }),
    sendChannel: jest.fn().mockResolvedValue({ id: 'm-novo' }),
    markRead: jest.fn().mockResolvedValue(undefined),
    dismiss: jest.fn().mockResolvedValue(undefined),
    presentFailure: jest.fn().mockResolvedValue(undefined)
  }
}

const dm = { type: 'dm', conversation_id: 'c1', conversation_type: 'dm' }
const mention = { type: 'mention', channel_id: 'ch1', message_id: 'm9' }

describe('sendQuickReply', () => {
  it('DM: envia, marca como lida até a enviada e fecha a notificação', async () => {
    const deps = fakeDeps()
    const reply = input(dm)
    await expect(sendQuickReply(reply, deps)).resolves.toBe('sent')
    expect(deps.sendConversation).toHaveBeenCalledWith('c1', 'oi')
    expect(deps.markRead).toHaveBeenCalledWith('c1', 'm-novo')
    expect(deps.dismiss).toHaveBeenCalledWith(reply.identifier)
    expect(deps.presentFailure).not.toHaveBeenCalled()
  })

  it('menção: responde no canal citando, sem marcar lida', async () => {
    const deps = fakeDeps()
    await expect(sendQuickReply(input(mention), deps)).resolves.toBe('sent')
    expect(deps.sendChannel).toHaveBeenCalledWith('ch1', 'oi', 'm9')
    expect(deps.markRead).not.toHaveBeenCalled()
    expect(deps.dismiss).toHaveBeenCalled()
  })

  it('texto só de espaços não envia e só fecha a notificação', async () => {
    const deps = fakeDeps()
    await expect(sendQuickReply(input(dm, '   '), deps)).resolves.toBe('skipped')
    expect(deps.sendConversation).not.toHaveBeenCalled()
    expect(deps.dismiss).toHaveBeenCalled()
  })

  it('o texto vai sem os espaços das pontas', async () => {
    const deps = fakeDeps()
    await sendQuickReply(input(dm, '  oi  '), deps)
    expect(deps.sendConversation).toHaveBeenCalledWith('c1', 'oi')
  })

  it('falha: mostra o aviso com o motivo e os dados da original, sem marcar lida', async () => {
    const deps = fakeDeps()
    deps.sendChannel.mockRejectedValue(new ApiError(429, 'x', 'slowmode'))
    await expect(sendQuickReply(input(mention), deps)).resolves.toBe('failed')
    expect(deps.presentFailure).toHaveBeenCalledWith('Modo lento: espere um pouco para mandar outra mensagem.', mention)
    expect(deps.markRead).not.toHaveBeenCalled()
    expect(deps.dismiss).toHaveBeenCalled()
  })

  it('erro ao marcar como lida não vira falha: a mensagem já foi', async () => {
    const deps = fakeDeps()
    deps.markRead.mockRejectedValue(new Error('rede'))
    await expect(sendQuickReply(input(dm), deps)).resolves.toBe('sent')
    expect(deps.presentFailure).not.toHaveBeenCalled()
  })

  it('push sem resposta possível não envia nada, mas fecha a notificação (senão o "enviando" gira para sempre)', async () => {
    const deps = fakeDeps()
    const reply = input({ type: 'friend_request' })
    await expect(sendQuickReply(reply, deps)).resolves.toBe('skipped')
    expect(deps.sendConversation).not.toHaveBeenCalled()
    expect(deps.sendChannel).not.toHaveBeenCalled()
    expect(deps.dismiss).toHaveBeenCalledWith(reply.identifier)
  })

  it('abandonQuickReply: mostra o aviso genérico e fecha a notificação', async () => {
    const deps = fakeDeps()
    const reply = input(dm)
    await abandonQuickReply(reply, deps)
    expect(deps.presentFailure).toHaveBeenCalledWith('Toque para abrir a conversa e tentar de novo.', dm)
    expect(deps.dismiss).toHaveBeenCalledWith(reply.identifier)
  })

  it('a mesma resposta entregue duas vezes (tarefa + listener) sai uma vez só', async () => {
    const deps = fakeDeps()
    const reply = input(dm)
    const results = await Promise.all([sendQuickReply(reply, deps), sendQuickReply({ ...reply }, deps)])
    expect(results.sort()).toEqual(['sent', 'skipped'])
    expect(deps.sendConversation).toHaveBeenCalledTimes(1)
  })
})
