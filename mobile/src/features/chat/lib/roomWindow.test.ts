import { MESSAGE_LIMIT, type Message } from '../api/messages'
import { afterReconnect, aroundWindow, EMPTY_WINDOW, presentWindow, withLiveEvent, withNewer, withOlder } from './roomWindow'

const at = (n: number): string => new Date(Date.UTC(2026, 11, 28, 10, 0, n)).toISOString()
const msg = (n: number, extra: Partial<Message> = {}): Message => ({ id: `m${String(n).padStart(4, '0')}`, author_id: 'u2', channel_id: 'c1', content: String(n), created_at: at(n), ...extra })
/** Da mais nova (`to`) para a mais antiga (`from`), como a API. */
const range = (from: number, to: number): Message[] => Array.from({ length: to - from + 1 }, (_, i) => msg(to - i))
const ids = (list: Message[]) => list.map((m) => Number(m.content))
const target = { kind: 'channel' as const, id: 'c1' }
const create = (m: Message) => ({ type: 'message:create', payload: { message: m } })

describe('janela do histórico', () => {
  it('abrir: página cheia tem mais antigas; curta não tem', () => {
    expect(presentWindow(range(1, MESSAGE_LIMIT))).toMatchObject({ status: 'ready', hasMore: true, detached: false })
    expect(presentWindow(range(1, 3)).hasMore).toBe(false)
  })

  it('rolar para cima junta as antigas e sabe quando acabou', () => {
    const win = withOlder(presentWindow(range(51, 100)), range(41, 50))
    expect(win.messages).toHaveLength(60)
    expect(win.hasMore).toBe(false)
  })

  it('pular para uma antiga: mensagem ao vivo não entra (faria um buraco), só conta', () => {
    const win = withLiveEvent(aroundWindow(range(1, 50)), create(msg(900)), target, 'eu')
    expect(win.messages).toHaveLength(50)
    expect(win).toMatchObject({ detached: true, missed: 1 })
  })

  it('no passado, editar e apagar as que estão na tela continua valendo', () => {
    const win = aroundWindow(range(1, 50))
    const edited = withLiveEvent(win, { type: 'message:update', payload: { message: msg(10, { content: '10', edited_at: at(99) }) } }, target, null)
    expect(edited.messages.find((m) => m.id === msg(10).id)?.edited_at).toBe(at(99))
    expect(withLiveEvent(win, { type: 'message:delete', payload: { message_id: msg(10).id, channel_id: 'c1' } }, target, null).messages).toHaveLength(49)
  })

  it('descer de volta: página cheia continua no passado; curta chegou ao presente', () => {
    const past = { ...aroundWindow(range(1, 50)), missed: 4 }
    expect(withNewer(past, range(51, 100))).toMatchObject({ detached: true, missed: 4 })
    expect(withNewer(past, range(51, 60))).toMatchObject({ detached: false, missed: 0 })
  })

  it('evento de outro canal devolve o mesmo objeto (a lista não redesenha)', () => {
    const win = presentWindow(range(1, 3))
    expect(withLiveEvent(win, create(msg(4, { channel_id: 'outro' })), target, null)).toBe(win)
  })
})

describe('a conexão voltou', () => {
  it('encostando no que havia, junta', () => {
    const win = afterReconnect(presentWindow(range(1, 60)), range(21, 70), true)
    expect(ids(win.messages)).toEqual(ids(range(1, 70)))
  })

  it('tira as que foram apagadas enquanto eu estava fora, e só as do trecho que veio', () => {
    const page = range(21, 70).filter((m) => m.id !== msg(40).id)
    const win = afterReconnect(presentWindow([msg(80), ...range(1, 60)]), page, true)
    expect(ids(win.messages)).toEqual([80, ...ids(range(1, 70)).filter((n) => n !== 40)])
  })

  // Regressão: juntava as 50 mais novas às antigas e o que ficou no meio sumia sem aviso.
  it('passou mais de uma página e eu estava no fim: mostra as novas, sem buraco', () => {
    const win = afterReconnect(presentWindow(range(1, 50)), range(201, 250), true)
    expect(ids(win.messages)).toEqual(ids(range(201, 250)))
    expect(win.hasMore).toBe(true)
  })

  it('passou mais de uma página e eu lia o passado: fico onde estava e dá para descer', () => {
    const before = presentWindow(range(1, 50))
    const win = afterReconnect(before, range(201, 250), false)
    expect(win.messages).toBe(before.messages)
    expect(win).toMatchObject({ detached: true, missed: MESSAGE_LIMIT })
  })

  it('já no passado, ou sem nada novo: não mexe; sala vazia recebe a página', () => {
    const past = aroundWindow(range(1, 50))
    expect(afterReconnect(past, range(201, 250), true)).toBe(past)
    expect(afterReconnect(EMPTY_WINDOW, range(1, 3), true).messages).toHaveLength(3)
  })
})
