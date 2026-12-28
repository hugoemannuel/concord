import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useRailMenuTrigger } from './useRailMenuTrigger'

vi.mock('react', async () => {
  const actual = await vi.importActual<typeof import('react')>('react')
  return {
    ...actual,
    useRef: <T,>(initial: T) => ({ current: initial }),
    useMemo: <T,>(factory: () => T) => factory()
  }
})

function makeButton(): HTMLButtonElement {
  return {
    getBoundingClientRect: () => ({ left: 10, right: 58, top: 20, bottom: 68, width: 48, height: 48 })
  } as unknown as HTMLButtonElement
}

function makePointerEvent(button: HTMLButtonElement): React.PointerEvent<HTMLButtonElement> {
  return {
    pointerType: 'touch',
    clientX: 30,
    clientY: 40,
    target: button,
    currentTarget: button
  } as unknown as React.PointerEvent<HTMLButtonElement>
}

function makeContextEvent(button: HTMLButtonElement): React.MouseEvent<HTMLButtonElement> {
  return {
    clientX: 32,
    clientY: 44,
    currentTarget: button,
    preventDefault: vi.fn()
  } as unknown as React.MouseEvent<HTMLButtonElement>
}

beforeEach(() => {
  vi.useFakeTimers()
  vi.stubGlobal('document', new EventTarget())
})
afterEach(() => {
  vi.unstubAllGlobals()
  vi.useRealTimers()
})

describe('useRailMenuTrigger', () => {
  it('com touchLongPress padrão (true), segurar o dedo abre o menu ao lado do ícone', () => {
    const open = vi.fn()
    const trigger = useRailMenuTrigger(open)
    const btn = makeButton()

    trigger.onPointerDown(makePointerEvent(btn))
    vi.advanceTimersByTime(500)
    expect(open).toHaveBeenCalledTimes(1)
  })

  it('com touchLongPress false, ignora toque longo mas mantém onContextMenu funcionando', () => {
    const open = vi.fn()
    const trigger = useRailMenuTrigger(open, { touchLongPress: false })
    const btn = makeButton()

    trigger.onPointerDown(makePointerEvent(btn))
    vi.advanceTimersByTime(1000)
    expect(open).not.toHaveBeenCalled()

    const ctx = makeContextEvent(btn)
    trigger.onContextMenu(ctx)
    expect(ctx.preventDefault).toHaveBeenCalledTimes(1)
    expect(open).toHaveBeenCalledTimes(1)
  })
})
