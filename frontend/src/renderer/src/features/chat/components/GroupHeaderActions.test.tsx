import { beforeEach, describe, expect, it, vi } from 'vitest'

const state = vi.hoisted(() => ({ roomy: true, open: null as unknown, menu: null as unknown }))
vi.mock('../../../shared/hooks/useMediaQuery', () => ({ useMediaQuery: () => state.roomy }))
vi.mock('../../call/components/GroupCallButtons', () => ({ default: () => <u>ligar</u> }))
vi.mock('../../disappearing/components/DisappearingButton', () => ({ default: () => <u>relógio</u> }))
vi.mock('react', async (original) => {
  const react = await original<typeof import('react')>()
  // O menu nasce aberto quando o teste pede (o render de servidor não clica).
  return { ...react, useState: (init: unknown) => react.useState(state.open ?? init) }
})
vi.mock('../../../shared/ui/ActionMenu', () => ({
  default: (props: unknown) => {
    state.menu = props
    return null
  }
}))

import { renderToStaticMarkup } from 'react-dom/server'
import GroupHeaderActions from './GroupHeaderActions'

const on = { onToggleMembers: vi.fn(), onAdd: vi.fn(), onLeave: vi.fn() }
const html = (over: object = {}): string =>
  renderToStaticMarkup(
    <GroupHeaderActions conversationId="g1" full={false} membersShown={false} {...on} {...over} />
  )

interface Menu {
  groups: { action: string; label: string }[][]
  onAction: (action: string) => void
}

describe('GroupHeaderActions', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    Object.assign(state, { roomy: true, open: null, menu: null })
  })

  it('com espaço, todos os botões no topo', () => {
    expect(html()).toContain('Adicionar amigos ao grupo')
    expect(html()).toContain('Sair do grupo')
    expect(html()).not.toContain('Mais ações')
  })

  it('apertado, ligar fica e o resto vai para o menu', () => {
    state.roomy = false
    expect(html()).toContain('ligar')
    expect(html()).toContain('Mais ações')
    expect(html()).not.toContain('Sair do grupo')
  })

  it('o menu faz o mesmo que os botões; grupo cheio não oferece adicionar', () => {
    state.roomy = false
    state.open = {}
    html({ membersShown: true })
    const menu = state.menu as Menu
    expect(menu.groups.flat().map((i) => i.label)).toEqual([
      'Ocultar lista de membros',
      'Adicionar amigos ao grupo',
      'Sair do grupo'
    ])
    for (const { action } of menu.groups.flat()) menu.onAction(action)
    expect(on.onToggleMembers).toHaveBeenCalledTimes(1)
    expect(on.onAdd).toHaveBeenCalledTimes(1)
    expect(on.onLeave).toHaveBeenCalledTimes(1)
    html({ full: true })
    expect((state.menu as Menu).groups.flat().map((i) => i.action)).toEqual(['members', 'leave'])
  })
})
