import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinnableHost, type PinnableHost } from './pinnableHost'
import type { PanelState } from './pinnablePanel'

const DELAY = 150

interface FakeHost {
  host: PinnableHost
  /** Focos e mudanças do painel, na ordem. */
  log: string[]
  inside: object
  state: () => PanelState
}

function setup(): FakeHost {
  const log: string[] = []
  let state: PanelState = 'closed'
  const host = createPinnableHost({
    delay: DELAY,
    onChange: (next) => {
      state = next
      log.push(next)
    }
  })
  const inside = {}
  const button = (name: string): object => ({ focus: () => log.push(`foco: ${name}`) })
  host.attach({
    querySelector: (selector: string) => button(selector === 'button' ? 'botão' : 'painel'),
    contains: (target: unknown) => target === inside
  } as unknown as HTMLElement)
  return { host, log, inside, state: () => state }
}
const wait = (): void => void vi.advanceTimersByTime(DELAY)
const focusOn = (visible: boolean): never => ({ target: { matches: () => visible } }) as never
const blurTo = (relatedTarget: unknown, contains = false): never =>
  ({ relatedTarget, currentTarget: { contains: () => contains } }) as never
const key = (name: string): { key: string; stopPropagation: ReturnType<typeof vi.fn> } => ({
  key: name,
  stopPropagation: vi.fn()
})

beforeEach(() => vi.useFakeTimers())
afterEach(() => vi.useRealTimers())

describe('createPinnableHost', () => {
  it('mouse por cima espia; o clique fixa e o foco entra no painel', () => {
    const { host, log, state } = setup()
    host.events.onMouseEnter()
    wait()
    expect(state()).toBe('peek')
    host.press()
    host.focusPanel()
    host.events.onMouseLeave()
    wait()
    expect(log).toEqual(['peek', 'pinned', 'foco: painel'])
  })

  it('foco do teclado espia; indo para outro botão da barra, fecha', () => {
    const { host, state } = setup()
    host.events.onFocus(focusOn(true))
    expect(state()).toBe('peek')
    host.events.onBlur(blurTo({}, true))
    wait()
    expect(state()).toBe('peek')
    host.events.onBlur(blurTo({}))
    wait()
    expect(state()).toBe('closed')
  })

  it('fixado: Tab para fora fecha; perder o foco para lugar nenhum, não', () => {
    const { host, state } = setup()
    host.press()
    host.events.onBlur(blurTo(null))
    wait()
    expect(state()).toBe('pinned')
    host.events.onBlur(blurTo({}))
    expect(state()).toBe('closed')
  })

  // Na ordem contrária o foco sumia com o painel, ou reabria o que acabou de fechar.
  it('Esc devolve o foco ao botão e só então fecha, sem fechar mais nada na tela', () => {
    const { host, log } = setup()
    host.press()
    const escape = key('Escape')
    host.onKeyDown(escape)
    expect(log).toEqual(['pinned', 'foco: botão', 'closed'])
    expect(escape.stopPropagation).toHaveBeenCalledTimes(1)
  })

  it('outra tecla não fecha', () => {
    const { host, state } = setup()
    host.press()
    const enter = key('Enter')
    host.onKeyDown(enter)
    expect(state()).toBe('pinned')
    expect(enter.stopPropagation).not.toHaveBeenCalled()
  })

  it('Esc com o foco fora dele devolve o foco; clique fora fecha sem roubar o foco', () => {
    const { host, log, inside } = setup()
    host.press()
    host.dismissed('escape')
    host.press()
    host.dismissed('outside')
    expect(log).toEqual(['pinned', 'foco: botão', 'closed', 'pinned', 'closed'])
    expect(host.contains(inside as Node)).toBe(true)
    expect(host.contains({} as Node)).toBe(false)
  })

  it('fora da tela não quebra', () => {
    const { host, inside, state } = setup()
    host.press()
    host.attach(null)
    host.focusPanel()
    host.dismiss()
    expect(host.contains(inside as Node)).toBe(false)
    expect(state()).toBe('closed')
  })
})
