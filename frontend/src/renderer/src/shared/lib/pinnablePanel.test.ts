import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinnablePanel, type PanelState, type PinnablePanel } from './pinnablePanel'

const DELAY = 150

function setup(): { panel: PinnablePanel; state: () => PanelState; changes: PanelState[] } {
  const changes: PanelState[] = []
  const panel = createPinnablePanel({ delay: DELAY, onChange: (next) => changes.push(next) })
  return { panel, state: () => changes.at(-1) ?? 'closed', changes }
}
const wait = (): void => void vi.advanceTimersByTime(DELAY)

beforeEach(() => vi.useFakeTimers())
afterEach(() => vi.useRealTimers())

describe('createPinnablePanel: espiar', () => {
  it('o mouse abre depois do atraso e fecha ao sair', () => {
    const { panel, state } = setup()
    panel.pointer(true)
    expect(state()).toBe('closed')
    wait()
    expect(state()).toBe('peek')
    panel.pointer(false)
    wait()
    expect(state()).toBe('closed')
  })

  it('o foco do teclado abre na hora e segura mesmo sem o mouse; o do clique, não', () => {
    const { panel, state } = setup()
    panel.focus(true)
    expect(state()).toBe('peek')
    panel.pointer(true)
    panel.pointer(false)
    wait()
    expect(state()).toBe('peek')
    panel.blur(true)
    wait()
    expect(state()).toBe('closed')
    panel.focus(false)
    wait()
    expect(state()).toBe('closed')
  })
})

describe('createPinnablePanel: fixar', () => {
  // No toque não há mouse por cima: sem fixar, o painel nem abriria.
  it('o clique abre sem depender do mouse, e outro clique fecha', () => {
    const { panel, state } = setup()
    panel.press()
    expect(state()).toBe('pinned')
    panel.press()
    expect(state()).toBe('closed')
  })

  it('fixado, o mouse sair não fecha, nem o atraso que já corria o rebaixa', () => {
    const { panel, state, changes } = setup()
    panel.pointer(true)
    panel.press()
    wait()
    panel.pointer(false)
    wait()
    expect(state()).toBe('pinned')
    expect(changes).toEqual(['pinned'])
  })

  it('espiando, o clique fixa', () => {
    const { panel, changes } = setup()
    panel.pointer(true)
    wait()
    panel.press()
    expect(changes).toEqual(['peek', 'pinned'])
  })

  it('o foco ir para outro lugar fecha; sumir (clique no vazio, outra janela), não', () => {
    const { panel, state } = setup()
    panel.press()
    panel.focus(true)
    panel.blur(false)
    wait()
    expect(state()).toBe('pinned')
    panel.blur(true)
    expect(state()).toBe('closed')
  })
})

describe('createPinnablePanel: fechar', () => {
  it('fecha na hora, e com o mouse ainda em cima só reabre quando ele voltar', () => {
    const { panel, state } = setup()
    panel.pointer(true)
    wait()
    panel.close()
    wait()
    expect(state()).toBe('closed')
    panel.pointer(true)
    wait()
    expect(state()).toBe('peek')
  })

  // Regressão: o painel some debaixo do mouse, o navegador não avisa a saída, e o seletor de
  // telas, ao fechar, devolve o foco ao botão: o painel reabria sozinho e ficava.
  it('fechado com o mouse em cima, o foco voltar ao botão não reabre', () => {
    const { panel, state } = setup()
    panel.pointer(true)
    panel.press()
    panel.close()
    panel.focus(false)
    wait()
    expect(state()).toBe('closed')
  })

  it('fechado, fechar de novo não avisa, e o que estava para abrir é cancelado', () => {
    const { panel, changes } = setup()
    panel.pointer(true)
    panel.close()
    wait()
    expect(changes).toEqual([])
  })
})
