import { request } from '../../../shared/api/client'
import { addReaction, deleteMessage, editMessage, pinMessage, removeReaction, unpinMessage } from './messageActions'
import { sendChannelMessage } from './messages'

jest.mock('../../../shared/api/client', () => {
  const actual = jest.requireActual('../../../shared/api/client')
  return { ...actual, request: jest.fn().mockResolvedValue(undefined) }
})

const channel = { kind: 'channel' as const, id: 'c1' }
const dm = { kind: 'conversation' as const, id: 'd1' }

describe('ações da mensagem (mesmas rotas do desktop)', () => {
  it('edita pelo PATCH da sala', async () => {
    await editMessage(dm, 'm1', 'novo')
    expect(request).toHaveBeenCalledWith('/conversations/d1/messages/m1', { method: 'PATCH', body: JSON.stringify({ content: 'novo' }) })
  })

  it('exclui no canal e na conversa', async () => {
    await deleteMessage(channel, 'm1')
    expect(request).toHaveBeenCalledWith('/channels/c1/messages/m1', { method: 'DELETE' })
    await deleteMessage(dm, 'm2')
    expect(request).toHaveBeenCalledWith('/conversations/d1/messages/m2', { method: 'DELETE' })
  })

  it('reage com POST e tira com DELETE e o emoji na query', async () => {
    await addReaction(channel, 'm1', '👍', true)
    expect(request).toHaveBeenCalledWith('/channels/c1/messages/m1/reactions', { method: 'POST', body: JSON.stringify({ emoji: '👍', super: true }) })
    await removeReaction(dm, 'm1', ':gato:')
    expect(request).toHaveBeenCalledWith('/conversations/d1/messages/m1/reactions?emoji=%3Agato%3A', { method: 'DELETE' })
  })

  it('fixa e desafixa no canal', async () => {
    await pinMessage('c1', 'm1')
    expect(request).toHaveBeenCalledWith('/channels/c1/pins/m1', { method: 'PUT' })
    await unpinMessage('c1', 'm1')
    expect(request).toHaveBeenCalledWith('/channels/c1/pins/m1', { method: 'DELETE' })
  })

  it('resposta vai no corpo do envio', async () => {
    await sendChannelMessage('c1', 'oi', { replyToId: 'm9' })
    expect(request).toHaveBeenCalledWith('/channels/c1/messages', { method: 'POST', body: JSON.stringify({ content: 'oi', attachment_ids: [], reply_to_id: 'm9' }) })
  })
})
