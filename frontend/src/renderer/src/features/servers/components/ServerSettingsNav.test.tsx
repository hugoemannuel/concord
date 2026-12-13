import { describe, expect, it } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import ServerSettingsNav from './ServerSettingsNav'

const sections = [
  { id: 'bans' as const, label: 'Banimentos', anyOf: 0 },
  { id: 'join-requests' as const, label: 'Pedidos de entrada', anyOf: 0 }
]
const render = (badges?: Partial<Record<'bans' | 'join-requests', number>>): string =>
  renderToStaticMarkup(
    <ServerSettingsNav
      serverName="Clube"
      sections={sections}
      currentId="bans"
      onGo={() => {}}
      isOwner
      onDelete={() => {}}
      onLeave={() => {}}
      badges={badges}
    />
  )

describe('ServerSettingsNav', () => {
  it('mostra a contagem de pendentes ao lado da seção', () => {
    const html = render({ 'join-requests': 3 })
    // O número fica escondido do leitor de tela, que lê "3 pendentes".
    expect(html).toContain('<span class="sr-only">3 pendentes</span>')
    expect(html).toMatch(/aria-hidden="true"[^>]*>3</)
  })

  it('zero ou sem contagem: sem selo', () => {
    expect(render({ 'join-requests': 0 })).not.toContain('pendentes')
    expect(render()).not.toContain('pendentes')
  })
})
