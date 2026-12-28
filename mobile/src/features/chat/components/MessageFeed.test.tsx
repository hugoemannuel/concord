import { act, fireEvent, render, screen } from '@testing-library/react-native'
import type { Message } from '../api/messages'
import { AT_END_PX } from '../lib/jumpToPresent'
import { MessageFeed } from './MessageFeed'

const mockRow = jest.fn()
jest.mock('./MessageItem', () => ({ MessageItem: ({ item }: { item: { message: { id: string } } }) => (mockRow(item.message.id), null) }))

const msg = (n: number, author = 'ana'): Message => ({ id: `m${n}`, author_id: author, content: `${n}`, created_at: `2026-12-28T10:00:${String(n).padStart(2, '0')}Z` })
const base = { hasMore: false, onLoadMore: () => {}, meId: 'eu' }
const list = () => screen.getByTestId('mensagens')
const scrollTo = (y: number) => fireEvent.scroll(list(), { nativeEvent: { contentOffset: { x: 0, y }, layoutMeasurement: { width: 360, height: 600 }, contentSize: { width: 360, height: 9000 } } })
const jumpButton = () => screen.queryByRole('button', { name: /Voltar às mensagens recentes/ })

/** Lista com o scrollToOffset espiado. */
async function open(props: Partial<Parameters<typeof MessageFeed>[0]> = {}) {
  const listRef = { current: null as never }
  const element = (over: typeof props = {}) => <MessageFeed {...base} messages={[msg(2), msg(1)]} listRef={listRef} {...props} {...over} />
  const view = await render(element())
  const scrollToOffset = jest.fn()
  Object.assign(listRef.current, { scrollToOffset })
  return { scrollToOffset, update: (over: typeof props) => view.rerender(element(over)) }
}

beforeEach(() => mockRow.mockClear())

describe('MessageFeed', () => {
  // Regressão: lendo mensagens antigas, cada mensagem nova empurrava a lista.
  it('quem está no meio da conversa continua no lugar; quem está no fim acompanha', async () => {
    await open()
    expect(list().props.maintainVisibleContentPosition).toEqual({ minIndexForVisible: 0, autoscrollToTopThreshold: AT_END_PX })
  })

  it('no trecho antigo a lista não gruda no fim e busca as mais novas ao descer', async () => {
    const onLoadNewer = jest.fn()
    await open({ detached: true, onLoadNewer })
    expect(list().props.maintainVisibleContentPosition.autoscrollToTopThreshold).toBeUndefined()
    await act(() => list().props.onStartReached())
    expect(onLoadNewer).toHaveBeenCalled()
  })

  it('chegou mensagem: só a linha nova é desenhada', async () => {
    const loaded = [msg(2), msg(1)]
    const { update } = await open({ messages: loaded })
    mockRow.mockClear()
    await update({ messages: [msg(3, 'bia'), ...loaded] })
    expect(mockRow.mock.calls.flat()).toEqual(['m3'])
  })

  it('rolou para cima: aparece o botão, com quantas chegaram; tocar volta ao fim', async () => {
    const { scrollToOffset, update } = await open()
    expect(jumpButton()).toBeNull()
    await scrollTo(900)
    await update({ messages: [msg(4), msg(3), msg(2), msg(1)] })
    expect(screen.getByRole('button', { name: 'Voltar às mensagens recentes, 2 novas' })).toBeOnTheScreen()
    await fireEvent.press(jumpButton()!)
    expect(scrollToOffset).toHaveBeenCalledWith({ offset: 0, animated: true })
    expect(jumpButton()).toBeNull()
  })

  // Regressão: descia até o fim do trecho antigo e só depois pulava para as novas.
  it('no trecho antigo o botão busca o presente e só então vai ao fim', async () => {
    const onReturnToPresent = jest.fn()
    const { scrollToOffset, update } = await open({ detached: true, missed: 5, onReturnToPresent })
    await fireEvent.press(screen.getByRole('button', { name: 'Voltar às mensagens recentes, 5 novas' }))
    expect(onReturnToPresent).toHaveBeenCalled()
    expect(scrollToOffset).not.toHaveBeenCalled()
    await update({ detached: false, missed: 0, messages: [msg(9), msg(8)] })
    expect(scrollToOffset).toHaveBeenCalledWith({ offset: 0, animated: false })
  })

  it('desceu lendo até o presente: a lista não pula', async () => {
    const { scrollToOffset, update } = await open({ detached: true })
    await update({ detached: false })
    expect(scrollToOffset).not.toHaveBeenCalled()
  })

  it('enviei: a conversa desce até a minha mensagem; a dos outros não mexe', async () => {
    const { scrollToOffset, update } = await open()
    await scrollTo(900)
    await update({ messages: [msg(3), msg(2), msg(1)] })
    expect(scrollToOffset).not.toHaveBeenCalled()
    await update({ messages: [msg(4, 'eu'), msg(3), msg(2), msg(1)] })
    expect(scrollToOffset).toHaveBeenCalledTimes(1)
  })

  it('avisa se a pessoa está no fim (a reconexão decide por isso)', async () => {
    const atEnd = { current: true }
    await open({ atEnd })
    await scrollTo(400)
    expect(atEnd.current).toBe(false)
    await scrollTo(0)
    expect(atEnd.current).toBe(true)
  })
})
