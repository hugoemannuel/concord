import { draftRequest, scheduleBlock } from './useScheduleDraft'

it('arquivo e campo vazio não agendam', () => {
  expect(scheduleBlock({ text: 'oi', hasFiles: true })).toContain('24 horas')
  expect(scheduleBlock({ text: ' ', hasFiles: false })).toContain('Escreva a mensagem')
  expect(scheduleBlock({ text: 'oi', hasFiles: false })).toBeNull()
})

it('conversa com cargos, sem resposta', () => {
  const input = { room: 'conversation:d1', text: ' oi ', hasFiles: false, replyToId: null, roleIdsFor: () => ['r1'], onScheduled: () => {} }
  expect(draftRequest(input)).toEqual({ conversation_id: 'd1', content: 'oi', mention_role_ids: ['r1'] })
})
