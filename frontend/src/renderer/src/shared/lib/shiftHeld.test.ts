import { describe, expect, it, vi } from 'vitest'
import { createShiftHeld } from './shiftHeld'

/** Uma "janela" com os eventos que o rastreador ouve. */
function setup(): {
  shift: ReturnType<typeof createShiftHeld>
  onChange: ReturnType<typeof vi.fn>
  fire: (type: string, props?: Record<string, unknown>) => void
  listeners: () => number
  stop: () => void
} {
  const byType = new Map<string, Set<(e: Event) => void>>()
  const target = {
    addEventListener: (type: string, fn: (e: Event) => void) => {
      byType.set(type, (byType.get(type) ?? new Set()).add(fn))
    },
    removeEventListener: (type: string, fn: (e: Event) => void) => byType.get(type)?.delete(fn)
  }
  const shift = createShiftHeld(() => target as unknown as Window)
  const onChange = vi.fn()
  const stop = shift.subscribe(onChange)
  let x = 0
  const fire = (type: string, props: Record<string, unknown> = {}): void => {
    const moved = type === 'mousemove' ? { screenX: ++x, screenY: 0 } : {}
    byType.get(type)?.forEach((fn) => fn({ shiftKey: false, target: null, ...moved, ...props } as unknown as Event))
  }
  return { shift, onChange, fire, stop, listeners: () => [...byType.values()].reduce((n, s) => n + s.size, 0) }
}

const down = { key: 'Shift', shiftKey: true }

describe('createShiftHeld', () => {
  it('segurar liga, soltar desliga', () => {
    const { shift, fire, onChange } = setup()
    expect(shift.isHeld()).toBe(false)
    fire('keydown', down)
    expect(shift.isHeld()).toBe(true)
    fire('keyup', { key: 'Shift' })
    expect(shift.isHeld()).toBe(false)
    expect(onChange).toHaveBeenCalledTimes(2)
  })

  it('a janela perde o foco com a tecla apertada: não fica presa', () => {
    const { shift, fire } = setup()
    fire('keydown', down)
    fire('blur')
    expect(shift.isHeld()).toBe(false)
  })

  it('solta fora da janela (sem keyup): o primeiro movimento do mouse corrige', () => {
    const { shift, fire } = setup()
    fire('keydown', down)
    fire('mousemove', { shiftKey: false })
    expect(shift.isHeld()).toBe(false)
  })

  it('já chega na mensagem com o Shift apertado: o movimento do mouse liga', () => {
    const { shift, fire } = setup()
    fire('mousemove', { shiftKey: true })
    expect(shift.isHeld()).toBe(true)
  })

  it('digitar com maiúscula não liga; mexer o mouse de novo libera', () => {
    const { shift, fire } = setup()
    fire('keydown', { key: 'o' })
    fire('keydown', down)
    expect(shift.isHeld()).toBe(false)
    fire('keydown', { key: 'A', shiftKey: true })
    fire('keyup', { key: 'Shift' })
    fire('mousemove')
    fire('keydown', down)
    expect(shift.isHeld()).toBe(true)
  })

  it('tecla junto do Shift (atalho ou maiúscula) desliga', () => {
    const { shift, fire } = setup()
    fire('keydown', down)
    fire('keydown', { key: 'M', shiftKey: true, ctrlKey: true })
    expect(shift.isHeld()).toBe(false)
  })

  it('o movimento falso do navegador (mesma posição, a lista andou) não conta como mouse', () => {
    const { shift, fire } = setup()
    fire('mousemove', { screenX: 50, screenY: 50 })
    fire('keydown', { key: 'o' })
    fire('mousemove', { screenX: 50, screenY: 50, shiftKey: true })
    expect(shift.isHeld()).toBe(false)
  })

  it('Shift+clique no texto (seleção) desliga até soltar; na barra de ações, não', () => {
    const { shift, fire } = setup()
    const inToolbar = { closest: (sel: string) => (sel === '[role="toolbar"]' ? {} : null) }
    fire('keydown', down)
    fire('mousedown', { shiftKey: true, target: inToolbar })
    expect(shift.isHeld()).toBe(true)
    fire('mousedown', { shiftKey: true, target: { closest: () => null } })
    expect(shift.isHeld()).toBe(false)
    fire('mousemove', { shiftKey: true })
    expect(shift.isHeld()).toBe(false)
    fire('keyup', { key: 'Shift' })
    fire('keydown', down)
    expect(shift.isHeld()).toBe(true)
  })

  it('sem ninguém ouvindo, solta os ouvintes e esquece o estado', () => {
    const { shift, fire, stop, listeners } = setup()
    fire('keydown', down)
    const other = shift.subscribe(vi.fn())
    stop()
    expect(shift.isHeld()).toBe(true)
    other()
    expect(listeners()).toBe(0)
    expect(shift.isHeld()).toBe(false)
  })
})
