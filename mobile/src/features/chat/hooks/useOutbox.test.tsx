import { act, renderHook } from '@testing-library/react-native'
import type { WsEvent } from '../../../shared/api/ws'
import { useAuthStore } from '../../auth/store/authStore'
import type { Message } from '../api/messages'
import type { SendOutcome } from '../lib/sendOutcome'
import { replyDrafts } from '../store/drafts'
import { discardPending, pendingMessages, retryPending } from '../store/pendingStore'
import { slowmodeUntil } from '../store/slowmodeStore'
import { useOutbox } from './useOutbox'

let mockEmit: (e: WsEvent) => void = () => {}
jest.mock('../../../shared/api/ws', () => ({ onWsEvent: (l: (e: WsEvent) => void) => ((mockEmit = l), () => {}) }))

const ROOM = 'channel:c1'
const ana = { id: 'm9', author_id: 'ana', content: 'bora?' } as Message
const pending = () => pendingMessages.get(ROOM).map((p) => [p.content, p.status, p.error])
/** O evento que o servidor manda para todos quando a mensagem entra. */
const echo = (content: string, author_id = 'eu') => act(async () => mockEmit({ type: 'message:create', payload: { message: { id: 'x', author_id, channel_id: 'c1', content } } }))

async function setup(rule = { seconds: 0, exempt: true }) {
  const answers: ((o: SendOutcome) => void)[] = []
  const send = jest.fn((_text: string, _extra?: unknown) => new Promise<SendOutcome>((resolve) => answers.push(resolve)))
  const { result } = await renderHook(() => useOutbox(ROOM, send, rule))
  const answer = (outcome: SendOutcome) => act(async () => answers.shift()?.(outcome))
  return { send, answer, outbox: (...args: Parameters<typeof result.current>) => result.current(...args) }
}

beforeEach(() => {
  useAuthStore.setState({ user: { id: 'eu' } as never })
  for (const s of [pendingMessages, replyDrafts, slowmodeUntil]) s.store.getState().clear()
})

describe('useOutbox', () => {
  it('a mensagem aparece como "enviando" na hora e some quando o servidor confirma', async () => {
    const { outbox, answer, send } = await setup()
    let done: Promise<SendOutcome> | undefined
    await act(async () => void (done = outbox(' oi ')))
    expect(pending()).toEqual([['oi', 'sending', null]])
    await answer('ok')
    expect(await done).toBe('ok')
    expect(pending()).toEqual([])
    expect(send).toHaveBeenCalledWith(' oi ', undefined)
  })

  it('sem rede: fica como "não enviada"; tentar de novo manda igual, com a resposta', async () => {
    replyDrafts.update(ROOM, ana)
    const { outbox, answer, send } = await setup()
    let done: Promise<SendOutcome> | undefined
    await act(async () => void (done = outbox('oi', { mentionRoleIds: ['r1'] })))
    expect(replyDrafts.get(ROOM)).toBeNull()
    await answer('no-connection')
    expect(await done).toBe('kept')
    expect(pending()).toEqual([['oi', 'failed', 'Sem conexão com o servidor.']])

    await act(async () => void retryPending(ROOM, pendingMessages.get(ROOM)[0].localId))
    expect(pending()).toEqual([['oi', 'sending', null]])
    expect(send).toHaveBeenLastCalledWith('oi', { replyToId: 'm9', mentionRoleIds: ['r1'] })
    await answer('ok')
    expect(pending()).toEqual([])
  })

  it('tentar de novo e o servidor recusar: diz por quê e continua ali', async () => {
    const { outbox, answer } = await setup()
    await act(async () => void outbox('oi'))
    await answer('no-answer')
    const retry = async (outcome: SendOutcome) => {
      await act(async () => void retryPending(ROOM, pendingMessages.get(ROOM)[0].localId))
      await answer(outcome)
      return pending()[0][2]
    }
    expect(await retry('forbidden')).toBe('Você não pode mais enviar mensagens aqui.')
    expect(await retry({ slowmode: 9 })).toBe('Modo lento: aguarde 9 s para mandar outra mensagem.')
    expect(await retry('error')).toBe('O servidor recusou a mensagem.')
    await act(async () => discardPending(ROOM, pendingMessages.get(ROOM)[0].localId))
    expect(pending()).toEqual([])
  })

  it('recusada (sem permissão): sai do chat e a resposta volta, para o campo devolver o texto', async () => {
    replyDrafts.update(ROOM, ana)
    const { outbox, answer } = await setup()
    let done: Promise<SendOutcome> | undefined
    await act(async () => void (done = outbox('oi')))
    await answer('forbidden')
    expect(await done).toBe('forbidden')
    expect(pending()).toEqual([])
    expect(replyDrafts.get(ROOM)?.id).toBe('m9')
  })

  it('o servidor gravou mas a resposta se perdeu: o evento tira a "não enviada"', async () => {
    const { outbox, answer } = await setup()
    await act(async () => void outbox('chegou?'))
    await answer('no-answer')
    await echo('chegou?', 'ana')
    expect(pending()).toHaveLength(1)
    await echo('chegou?')
    expect(pending()).toEqual([])
  })

  it('duas iguais: o evento da primeira, já confirmada, não leva a segunda', async () => {
    const { outbox, answer, send } = await setup()
    await act(async () => void outbox('ok'))
    await act(async () => void outbox('ok'))
    expect(send).toHaveBeenCalledTimes(1)
    await answer('ok')
    await echo('ok')
    expect(pending()).toEqual([['ok', 'sending', null]])
    expect(send).toHaveBeenCalledTimes(2)
  })

  it('anexo e comando não viram "enviando"; o anexo falho é do campo', async () => {
    const { outbox, answer } = await setup()
    let done: Promise<SendOutcome> | undefined
    await act(async () => void (done = outbox('foto', { attachmentIds: ['a1'] })))
    expect(pending()).toEqual([])
    await answer('no-connection')
    expect(await done).toBe('no-connection')
    await act(async () => void outbox('/play x'))
    expect(pending()).toEqual([])
  })

  it('modo lento: conta a espera depois de enviar e a que o servidor diz', async () => {
    const { outbox, answer } = await setup({ seconds: 30, exempt: false })
    await act(async () => void outbox('oi'))
    expect(slowmodeUntil.get(ROOM)).toBe(0)
    await answer('ok')
    const afterSend = slowmodeUntil.get(ROOM)
    expect(afterSend).toBeGreaterThan(Date.now() + 25_000)
    await act(async () => void outbox('de novo'))
    await answer({ slowmode: 100 })
    expect(slowmodeUntil.get(ROOM)).toBeGreaterThan(afterSend)
  })
})
