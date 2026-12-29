import { describe, expect, it } from 'vitest'
import { actionLabel, actionsFor, ACTIONS, TRIGGERS } from './catalog'

const types = (...args: Parameters<typeof actionsFor>): string[] => actionsFor(...args).map((a) => a.type)

describe('o que cabe em cada gatilho', () => {
  it('sem conversa nem pessoa, só mandar num canal', () => {
    expect(types('schedule')).toEqual(['send_message'])
    expect(types('member_leave')).toEqual(['send_message'])
    expect(types('member_join')).not.toContain('reply')
  })
  it('uma resposta só, e no máximo cinco ações', () => {
    expect(types('command')).toContain('random_reply')
    expect(types('command', ['reply'])).not.toContain('random_reply')
    expect(types('command', Array(5).fill('dm'))).toEqual([])
    expect(types('button')).not.toContain('delete_message')
    expect(types('button')).toEqual(expect.arrayContaining(['open_ticket', 'close_ticket']))
    expect(types('message')).not.toContain('open_ticket')
  })
  it('todo gatilho tem ao menos uma ação, e tudo tem nome', () => {
    for (const t of TRIGGERS) expect(actionsFor(t.type).length).toBeGreaterThan(0)
    for (const a of ACTIONS) expect(actionLabel(a.type)).toBe(a.label)
  })
})
