import { describe, expect, it, vi } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'

const server = { currentServer: { id: 'toca' } as { id: string } | null, channels: [{ id: 'g', name: 'geral', type: 'text' }, { id: 'v', name: 'Lobby', type: 'voice' }] }
vi.mock('../../servers/store/serverStore', () => ({ useServerStore: (pick: (s: typeof server) => unknown) => pick(server) }))
vi.mock('../hooks/useSalinhasSettings', () => ({
  useSalinhasSettings: () => ({ settings: { enabled: true, post_channel_id: null }, saving: false, save: () => {} })
}))

import SalinhasEmJogoSection from './SalinhasEmJogoSection'

describe('SalinhasEmJogoSection', () => {
  it('mostra só os canais de texto no canal dos convites', () => {
    const html = renderToStaticMarkup(<SalinhasEmJogoSection />)
    expect(html).toContain('# geral')
    expect(html).not.toContain('Lobby')
  })

  it('sem servidor aberto', () => {
    server.currentServer = null
    expect(renderToStaticMarkup(<SalinhasEmJogoSection />)).toContain('Abra um servidor primeiro.')
  })
})
