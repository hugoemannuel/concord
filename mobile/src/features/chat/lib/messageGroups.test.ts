import type { Message } from '../api/messages'
import { groupMessages, GROUP_WINDOW_MS } from './messageGroups'

const msg = (id: string, author: string, iso: string): Message => ({
  id,
  author_id: author,
  content: id,
  created_at: iso
})

// Entrada e saída da mais nova para a mais antiga (lista invertida).
describe('groupMessages', () => {
  it('mesma pessoa em seguida: só a mais antiga do bloco mostra o cabeçalho', () => {
    const items = groupMessages([msg('2', 'a', '2026-10-28T10:01:00Z'), msg('1', 'a', '2026-10-28T10:00:00Z')])
    expect(items.map((i) => [i.message.id, i.showHeader])).toEqual([
      ['2', false],
      ['1', true]
    ])
  })

  it('resposta abre bloco; a comum logo depois dela se agrupa', () => {
    const reply = { ...msg('2', 'a', '2026-10-28T10:01:00Z'), reply_to_id: '1' }
    const items = groupMessages([msg('3', 'a', '2026-10-28T10:02:00Z'), reply, msg('1', 'a', '2026-10-28T10:00:00Z')])
    expect(items.map((i) => [i.message.id, i.showHeader])).toEqual([
      ['3', false],
      ['2', true],
      ['1', true]
    ])
  })

  it('pessoa diferente quebra o bloco', () => {
    const items = groupMessages([msg('2', 'b', '2026-10-28T10:01:00Z'), msg('1', 'a', '2026-10-28T10:00:00Z')])
    expect(items.every((i) => i.showHeader)).toBe(true)
  })

  it('pausa maior que a janela quebra o bloco', () => {
    const later = new Date(Date.parse('2026-10-28T10:00:00Z') + GROUP_WINDOW_MS + 1000).toISOString()
    const items = groupMessages([msg('2', 'a', later), msg('1', 'a', '2026-10-28T10:00:00Z')])
    expect(items.every((i) => i.showHeader)).toBe(true)
  })

  it('mudança de dia quebra o bloco e marca o separador no começo do dia', () => {
    const items = groupMessages(
      [msg('2', 'a', '2026-10-29T12:00:00Z'), msg('1', 'a', '2026-10-28T12:00:00Z')],
      'UTC'
    )
    expect(items[1].showHeader).toBe(true)
    expect(items[1].dayLabel).toBe('2026-10-28')
    expect(items[0].dayLabel).toBe('2026-10-29')
    expect(items[0].showHeader).toBe(true)
  })

  it('dia repetido não repete o separador', () => {
    const items = groupMessages([msg('2', 'a', '2026-10-28T12:30:00Z'), msg('1', 'a', '2026-10-28T12:00:00Z')], 'UTC')
    expect(items[0].dayLabel).toBeNull()
    expect(items[1].dayLabel).toBe('2026-10-28')
  })

  it('resposta a um comando abre bloco (a linha "usou /comando" vai em cima do nome)', () => {
    const interaction = { user: { id: 'u', username: 'ana', display_name: 'Ana' }, command: 'rolar' }
    const items = groupMessages([{ ...msg('2', 'b', '2026-10-28T10:01:00Z'), interaction }, msg('1', 'b', '2026-10-28T10:00:00Z')])
    expect(items.map((i) => i.showHeader)).toEqual([true, true])
  })

  it('webhook com outro nome na mesma hora abre bloco; com o mesmo, junta', () => {
    const hook = (id: string, name: string, iso: string): Message => ({ ...msg(id, 'w', iso), webhook_id: 'w', author: { id: 'w', username: 'w', display_name: name } })
    const items = groupMessages([hook('3', 'Deploy', '2026-10-28T10:02:00Z'), hook('2', 'GitHub', '2026-10-28T10:01:00Z'), hook('1', 'GitHub', '2026-10-28T10:00:00Z')])
    expect(items.map((i) => i.showHeader)).toEqual([true, false, true])
  })

  it('lista vazia', () => {
    expect(groupMessages([])).toEqual([])
  })

  it('6 minutos depois ainda junta (a janela do desktop); enquete e mensagem do servidor nunca juntam', () => {
    const first = msg('1', 'a', '2026-10-28T10:00:00Z')
    const later = msg('2', 'a', '2026-10-28T10:06:00Z')
    const headers = (list: Message[]): boolean[] => groupMessages(list).map((i) => i.showHeader)
    expect(headers([later, first])).toEqual([false, true])
    expect(headers([{ ...later, poll: {} as Message['poll'] }, first])).toEqual([true, true])
    expect(headers([later, { ...first, system_kind: 'welcome' }])).toEqual([true, true])
  })
})
