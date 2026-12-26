import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'

vi.hoisted(() => {
  class MockAudioWorkletNode {}
  ;(globalThis as unknown as { AudioWorkletNode: unknown }).AudioWorkletNode = MockAudioWorkletNode
})

vi.mock('../../../../app/router', () => ({
  default: { navigate: vi.fn(), state: { location: { pathname: '/' } } }
}))

import { MAESTRO_USER_ID } from '../../../music/lib/music'
import type { ProfileCardView } from '../../lib/profileCardView'
import ProfileModalAboutTab from './ProfileModalAboutTab'

function baseView(overrides: Partial<ProfileCardView> = {}): ProfileCardView {
  return {
    inServer: true,
    nickname: null,
    canNickname: false,
    isServerOwner: false,
    memberRoles: [],
    role: { color: '#6366f1', avatar: 'bg-indigo-600' },
    isMe: false,
    isBot: false,
    annotatable: true,
    stranger: false,
    card: {
      id: 'u2',
      display_name: 'Fake',
      username: 'fake',
      bio: 'o cara que te come',
      links: ['https://salinha.app']
    },
    shownName: 'Fake',
    actionName: 'Fake',
    status: 'online',
    fallbackBanner: 'linear-gradient(135deg, #6366f1, #6366f1)',
    profileLoading: false,
    info: {
      tier: null,
      salinhaSince: '24 de out. de 2026',
      serverSince: '24 de out. de 2026',
      mutualFriends: [
        {
          id: 'u3',
          username: 'bia',
          display_name: 'Bia',
          created_at: '2026-01-01T00:00:00Z',
          updated_at: '2026-01-01T00:00:00Z'
        }
      ],
      mutualServers: [{ id: 's1', name: 'BH RX' }],
      mutualLoading: false,
      hasInfo: true
    },
    ...overrides
  }
}

describe('ProfileModalAboutTab', () => {
  it('renderiza bio, links e informações básicas sem repetir servidores/amigos em comum', () => {
    const html = renderToStaticMarkup(
      <ProfileModalAboutTab
        userId="u2"
        view={baseView()}
        live={false}
        look={{ background: ['#111'], ink: 'light' }}
        friend={true}
      />
    )
    expect(html).toContain('o cara que te come')
    expect(html).toContain('salinha.app')
    expect(html).toContain('24 de out. de 2026')
    expect(html).not.toContain('BH RX')
    expect(html).not.toContain('1 amigo em comum')
  })

  it('mostra skeleton de bio enquanto o perfil carrega sem bio', () => {
    const view = baseView({
      profileLoading: true,
      card: { id: 'u2', display_name: 'Fake', bio: '' }
    })
    const html = renderToStaticMarkup(
      <ProfileModalAboutTab
        userId="u2"
        view={view}
        live={false}
        look={{ background: ['#111'], ink: 'light' }}
        friend={false}
      />
    )
    expect(html).toContain('aria-hidden')
  })

  it('mostra instruções do Maestro quando o perfil é o bot Maestro', () => {
    const view = baseView({
      isBot: true,
      annotatable: false,
      card: { id: MAESTRO_USER_ID, display_name: 'Maestro', is_bot: true }
    })
    const html = renderToStaticMarkup(
      <ProfileModalAboutTab
        userId={MAESTRO_USER_ID}
        view={view}
        live={false}
        look={{ background: ['#111'], ink: 'light' }}
        friend={false}
      />
    )
    expect(html).toContain('/play')
  })
})
