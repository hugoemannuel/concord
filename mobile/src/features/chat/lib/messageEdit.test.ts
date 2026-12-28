import { ApiError } from '../../../shared/api/client'
import type { Message } from '../api/messages'
import { canEditMessage, editErrorMessage, editPlan } from './messageEdit'

const msg = (over: Partial<Message> = {}): Message => ({ id: 'm1', author_id: 'eu', content: 'oi', created_at: '2026-12-01T10:00:00Z', ...over })
const photo = { attachments: [{ id: 'a1', kind: 'image', content_type: 'image/png', filename: 'a.png', size_bytes: 1 }] } as Partial<Message>

describe('canEditMessage', () => {
  it('só a minha mensagem comum', () => {
    expect(canEditMessage(msg(), 'eu')).toBe(true)
    expect(canEditMessage(msg({ author_id: 'outro' }), 'eu')).toBe(false)
    expect(canEditMessage(msg(), undefined)).toBe(false)
  })

  it('sistema, encaminhada e figurinha sem texto não editam', () => {
    expect(canEditMessage(msg({ system_kind: 'birthday' }), 'eu')).toBe(false)
    expect(canEditMessage(msg({ forwarded_from: { message_id: 'x', author_id: 'a', author_name: 'A', created_at: '' } }), 'eu')).toBe(false)
    expect(canEditMessage(msg({ content: '', sticker_id: 's1' }), 'eu')).toBe(false)
    expect(canEditMessage(msg({ content: 'olha', sticker_id: 's1' }), 'eu')).toBe(true)
  })

  it('enquete e convite para a call não editam', () => {
    expect(canEditMessage(msg({ poll: { question: 'x' } as never }), 'eu')).toBe(false)
    expect(canEditMessage(msg({ call_invite: { call_id: 'c', channel_id: 'v' } }), 'eu')).toBe(false)
  })
})

describe('editPlan', () => {
  it('igual só fecha; diferente salva aparado', () => {
    expect(editPlan(msg(), ' oi ')).toEqual({ kind: 'unchanged' })
    expect(editPlan(msg(), ' tchau ')).toEqual({ kind: 'save', content: 'tchau' })
  })

  it('apagar o texto só vale com anexo ou GIF', () => {
    expect(editPlan(msg(), '  ')).toEqual({ kind: 'empty' })
    expect(editPlan(msg(photo), '')).toEqual({ kind: 'save', content: '' })
    expect(editPlan(msg({ gif_url: 'g' }), '')).toEqual({ kind: 'save', content: '' })
  })
})

describe('editErrorMessage', () => {
  it('diz o motivo que o servidor deu', () => {
    expect(editErrorMessage(new ApiError(403, 'x', 'not_author'))).toBe('Só quem escreveu a mensagem pode editar.')
    expect(editErrorMessage(new ApiError(404, 'x'))).toBe('Essa mensagem não existe mais.')
    expect(editErrorMessage(new ApiError(400, 'content is too long'))).toBe('A mensagem passou do limite de caracteres.')
    expect(editErrorMessage(new ApiError(400, 'this message cannot be edited'))).toBe('Essa mensagem não pode ser editada.')
    expect(editErrorMessage(new TypeError('Network request failed'))).toBe('Sem conexão com o servidor.')
    expect(editErrorMessage(new ApiError(500, 'internal error'))).toBe('Falha ao editar mensagem.')
  })
})
