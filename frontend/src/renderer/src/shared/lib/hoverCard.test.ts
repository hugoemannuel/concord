import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cardPlacement, createHoverCard, type HoverCardState } from './hoverCard'

const OPEN = { open: true, pinned: false }
const PINNED = { open: true, pinned: true }
const CLOSED = { open: false, pinned: false }

describe('createHoverCard', () => {
  const states: HoverCardState[] = []
  const card = (): ReturnType<typeof createHoverCard> =>
    createHoverCard({ openDelay: 300, closeDelay: 200, onChange: (s) => states.push(s) })

  beforeEach(() => {
    vi.useFakeTimers()
    states.length = 0
  })
  afterEach(() => vi.useRealTimers())

  it('mouse parado em cima abre depois do atraso; de passagem, não', () => {
    const c = card()
    c.pointer(true)
    vi.advanceTimersByTime(299)
    expect(states).toEqual([])
    c.pointer(false)
    vi.advanceTimersByTime(1000)
    expect(states).toEqual([])
    c.pointer(true)
    vi.advanceTimersByTime(300)
    expect(states).toEqual([OPEN])
  })

  it('atravessar do gatilho para o cartão não fecha; sair dos dois fecha', () => {
    const c = card()
    c.pointer(true)
    vi.advanceTimersByTime(300)
    c.pointer(false)
    vi.advanceTimersByTime(150)
    c.pointer(true)
    vi.advanceTimersByTime(1000)
    expect(states).toEqual([OPEN])
    c.pointer(false)
    vi.advanceTimersByTime(200)
    expect(states).toEqual([OPEN, CLOSED])
  })

  it('foco do teclado abre na hora e, ao sair, fecha', () => {
    const c = card()
    c.focus(true)
    expect(states).toEqual([OPEN])
    c.focus(false)
    vi.advanceTimersByTime(200)
    expect(states).toEqual([OPEN, CLOSED])
  })

  it('com o foco nele, tirar o mouse não fecha', () => {
    const c = card()
    c.focus(true)
    c.pointer(true)
    c.pointer(false)
    vi.advanceTimersByTime(1000)
    expect(states).toEqual([OPEN])
  })

  it('clicar (ou tocar) prende aberto: tirar o mouse não fecha, clicar de novo fecha', () => {
    const c = card()
    c.toggle()
    expect(states).toEqual([PINNED])
    c.pointer(true)
    c.pointer(false)
    vi.advanceTimersByTime(1000)
    expect(states).toEqual([PINNED])
    c.toggle()
    expect(states).toEqual([PINNED, CLOSED])
  })

  it('clicar com o cartão aberto pelo mouse prende, em vez de fechar', () => {
    const c = card()
    c.pointer(true)
    vi.advanceTimersByTime(300)
    c.toggle()
    expect(states).toEqual([OPEN, PINNED])
  })

  it('clique que faz outra coisa some com o cartão, a não ser que esteja preso', () => {
    const c = card()
    c.pointer(true)
    c.release()
    vi.advanceTimersByTime(1000)
    expect(states).toEqual([])
    c.toggle()
    c.release()
    expect(states).toEqual([PINNED])
  })

  it('fechar (Esc) solta o preso e cancela o que estava agendado', () => {
    const c = card()
    c.toggle()
    c.close()
    expect(states).toEqual([PINNED, CLOSED])
    c.pointer(true)
    c.close()
    vi.advanceTimersByTime(1000)
    expect(states).toEqual([PINNED, CLOSED])
  })

  it('fechado com o foco ainda nele, passar o mouse e sair não reabre', () => {
    const c = card()
    c.focus(true)
    c.close()
    c.pointer(true)
    c.pointer(false)
    vi.advanceTimersByTime(1000)
    expect(states).toEqual([OPEN, CLOSED])
  })

  it('desmontar cancela a abertura agendada', () => {
    const c = card()
    c.pointer(true)
    c.cancel()
    vi.advanceTimersByTime(1000)
    expect(states).toEqual([])
  })
})

describe('cardPlacement', () => {
  const desktop = { width: 1280, height: 800 }
  const phone = { width: 360, height: 740 }

  it('barra no pé da lateral: ao lado, crescendo para cima', () => {
    const bar = { left: 80, right: 300, top: 700, bottom: 730 }
    expect(cardPlacement(bar, 320, desktop)).toEqual({
      left: 308,
      width: 320,
      bottom: 70,
      maxHeight: 722
    })
  })

  it('gatilho no alto: ao lado, crescendo para baixo', () => {
    const item = { left: 80, right: 300, top: 60, bottom: 110 }
    expect(cardPlacement(item, 320, desktop)).toEqual({
      left: 308,
      width: 320,
      top: 60,
      maxHeight: 732
    })
  })

  it('selo do cabeçalho: embaixo, sem cobrir o cabeçalho', () => {
    const chip = { left: 180, right: 220, top: 40, bottom: 58 }
    expect(cardPlacement(chip, 320, desktop, 'bottom')).toEqual({
      left: 180,
      width: 320,
      top: 66,
      maxHeight: 726
    })
  })

  it('em 360 px não há lado: em cima da barra, dentro da tela', () => {
    const bar = { left: 80, right: 350, top: 640, bottom: 670 }
    expect(cardPlacement(bar, 320, phone)).toEqual({
      left: 32,
      width: 320,
      bottom: 108,
      maxHeight: 624
    })
  })

  it('tela mais estreita que o cartão: ele encolhe e guarda a margem', () => {
    const bar = { left: 0, right: 300, top: 20, bottom: 50 }
    expect(cardPlacement(bar, 320, { width: 300, height: 600 })).toMatchObject({
      left: 8,
      width: 284,
      top: 58
    })
  })
})
