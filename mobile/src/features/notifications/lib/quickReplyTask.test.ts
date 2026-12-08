import * as Notifications from 'expo-notifications'
import * as TaskManager from 'expo-task-manager'
import { QUICK_REPLY_TASK, registerQuickReplyTask, runQuickReplyTask } from './quickReplyTask'

const reply = {
  actionIdentifier: 'reply',
  userText: 'oi',
  notification: { request: { identifier: 'n1', content: { data: { type: 'dm', conversation_id: 'c1' } } } }
}

const deps = () => ({
  ensureSession: jest.fn().mockResolvedValue(true),
  send: jest.fn().mockResolvedValue('sent'),
  abandon: jest.fn().mockResolvedValue(undefined)
})

describe('tarefa da resposta em segundo plano', () => {
  it('é definida na importação (com o app fechado nenhuma tela monta)', () => {
    expect(TaskManager.defineTask).toHaveBeenCalledWith('salinha-quick-reply', expect.any(Function))
    expect(QUICK_REPLY_TASK).toBe('salinha-quick-reply')
  })

  it('resposta: garante a sessão e envia', async () => {
    const d = deps()
    await runQuickReplyTask({ data: reply }, d)
    expect(d.ensureSession).toHaveBeenCalled()
    expect(d.send).toHaveBeenCalledWith({ identifier: 'n1', text: 'oi', data: { type: 'dm', conversation_id: 'c1' } })
  })

  it('push só de dados que também acorda a tarefa: ignora', async () => {
    const d = deps()
    await runQuickReplyTask({ data: { title: 'x' } }, d)
    expect(d.ensureSession).not.toHaveBeenCalled()
    expect(d.send).not.toHaveBeenCalled()
  })

  it('sem sessão: não envia, avisa e fecha a notificação', async () => {
    const d = deps()
    d.ensureSession.mockResolvedValue(false)
    await runQuickReplyTask(reply, d)
    expect(d.send).not.toHaveBeenCalled()
    expect(d.abandon).toHaveBeenCalledWith(expect.objectContaining({ identifier: 'n1' }))
  })

  it('erro ao carregar a sessão conta como sem sessão', async () => {
    const d = deps()
    d.ensureSession.mockRejectedValue(new Error('keystore'))
    await runQuickReplyTask(reply, d)
    expect(d.send).not.toHaveBeenCalled()
    expect(d.abandon).toHaveBeenCalled()
  })

  it('registra a tarefa no expo-notifications', async () => {
    await registerQuickReplyTask()
    expect(Notifications.registerTaskAsync).toHaveBeenCalledWith('salinha-quick-reply')
  })
})
