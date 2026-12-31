import { describe, expect, it } from 'vitest'
import { CALL_MIN_PX, CHAT_MIN_PX, splitKeyStep, splitShare } from './callSplit'

const TOTAL = 1000

describe('splitShare (chamada em cima, conversa embaixo)', () => {
  it('a divisória no meio dá metade para cada', () => {
    expect(splitShare(500, TOTAL)).toBe(0.5)
  })
  it('perto do fundo a conversa some e a chamada ocupa tudo', () => {
    expect(splitShare(980, TOTAL)).toBe(1)
    expect(splitShare(5000, TOTAL)).toBe(1)
  })
  it('a conversa aberta não fica menor que o mínimo, nem a chamada', () => {
    expect(splitShare(TOTAL - CHAT_MIN_PX + 40, TOTAL)).toBe((TOTAL - CHAT_MIN_PX) / TOTAL)
    expect(splitShare(10, TOTAL)).toBe(CALL_MIN_PX / TOTAL)
  })
  it('sem altura para as duas, só a chamada', () => {
    expect(splitShare(200, CALL_MIN_PX + CHAT_MIN_PX - 1)).toBe(1)
  })
})

describe('splitKeyStep', () => {
  it('seta para cima abre a conversa mesmo com a chamada ocupando tudo', () => {
    expect(splitKeyStep(1, 'ArrowUp', TOTAL)).toBe((TOTAL - CHAT_MIN_PX) / TOTAL)
  })
  it('seta para baixo devolve espaço à chamada até fechar a conversa', () => {
    expect(splitKeyStep(0.5, 'ArrowDown', TOTAL)).toBeCloseTo(0.55)
    expect(splitKeyStep((TOTAL - CHAT_MIN_PX) / TOTAL, 'ArrowDown', TOTAL)).toBe(1)
    expect(splitKeyStep(1, 'ArrowDown', TOTAL)).toBe(1)
  })
  it('Home é a menor chamada, End a maior; outra tecla não é com ela', () => {
    expect(splitKeyStep(0.7, 'Home', TOTAL)).toBe(CALL_MIN_PX / TOTAL)
    expect(splitKeyStep(0.7, 'End', TOTAL)).toBe(1)
    expect(splitKeyStep(0.7, 'ArrowLeft', TOTAL)).toBeNull()
  })
})
