import { advanceJump, animatesToEnd, countNewSince, JUMP_INITIAL, jumpLabel, newCountText } from './jumpToPresent'

const m = (created_at: string, author_id = 'outra') => ({ created_at, author_id })

describe('voltar às mensagens recentes', () => {
  it('perto do fim não aparece; uma tela acima, aparece', () => {
    expect(advanceJump(JUMP_INITIAL, 20, 700, 't1')).toBe(JUMP_INITIAL)
    expect(advanceJump(JUMP_INITIAL, 650, 700, 't1')).toEqual({ far: true, leftAt: 't1' })
  })

  it('a marca de onde saí não anda enquanto chega mensagem, e some quando volto ao fim', () => {
    const left = advanceJump(JUMP_INITIAL, 200, 700, 't1')
    expect(left).toEqual({ far: false, leftAt: 't1' })
    expect(advanceJump(left, 260, 700, 't9')).toBe(left)
    expect(advanceJump(left, 10, 700, 't9')).toEqual(JUMP_INITIAL)
  })

  it('conta só as dos outros que vieram depois', () => {
    const list = [m('t5'), m('t4', 'eu'), m('t3'), m('t2')]
    expect(countNewSince(list, 't2', 'eu')).toBe(2)
    expect(countNewSince(list, null, 'eu')).toBe(0)
    expect(countNewSince(list, 't0', 'eu')).toBe(3)
  })

  it('perto desce animando; muito longe vai direto', () => {
    expect(animatesToEnd(1500, 700)).toBe(true)
    expect(animatesToEnd(9000, 700)).toBe(false)
  })

  it('selo e nome do botão', () => {
    expect([0, 7, 120].map(newCountText)).toEqual(['', '7', '99+'])
    expect(jumpLabel(0)).toBe('Voltar às mensagens recentes')
    expect(jumpLabel(1)).toBe('Voltar às mensagens recentes, 1 nova')
    expect(jumpLabel(120)).toBe('Voltar às mensagens recentes, mais de 99 novas')
  })
})
