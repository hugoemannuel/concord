import { describe, expect, it, vi } from 'vitest'

const h = vi.hoisted(() => ({ state: { status: 'loading' } as unknown, serverId: 's1' as string | null }))
vi.mock('../hooks/useServerCard', () => ({ useServerCard: () => h.state }))
vi.mock('../store/serverCardStore', () => ({
  useServerCardStore: (select: (s: unknown) => unknown) => select({ serverId: h.serverId, close: () => {} })
}))
vi.mock('../../../shared/ui/Modal', () => ({ default: ({ children }: { children: React.ReactNode }) => <div>{children}</div> }))
vi.mock('./ServerCardView', () => ({
  default: ({ card }: { card: { name: string } }) => <p>cartão {card.name}</p>,
  LockedServerCard: () => <p>trancado</p>
}))
vi.mock('../../joinrequests/components/JoinRequestAction', () => ({
  default: ({ serverId, serverName }: { serverId: string; serverName: string }) => (
    <p>
      pedir {serverId} {serverName}
    </p>
  )
}))

import { renderToStaticMarkup } from 'react-dom/server'
import ServerCardHost from './ServerCardHost'

const render = (): string => renderToStaticMarkup(<ServerCardHost />)

describe('ServerCardHost', () => {
  it('pronto: o cartão e, embaixo, o pedido de entrada', () => {
    h.state = { status: 'ready', card: { name: 'Clube' } }
    const html = render()
    expect(html).toContain('cartão Clube')
    expect(html).toContain('pedir s1 Clube')
  })

  it('carregando: só a rodinha', () => {
    h.state = { status: 'loading' }
    const html = render()
    expect(html).toContain('Carregando o cartão do servidor')
    expect(html).not.toContain('pedir')
  })

  it('erro: trancado, sem pedido', () => {
    h.state = { status: 'error' }
    const html = render()
    expect(html).toContain('trancado')
    expect(html).not.toContain('pedir')
  })

  it('fechado: nada', () => {
    h.serverId = null
    expect(render()).toBe('')
  })
})
