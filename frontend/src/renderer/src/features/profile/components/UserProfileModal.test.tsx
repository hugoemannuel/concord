import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'

vi.hoisted(() => {
  class MockAudioWorkletNode {}
  ;(globalThis as unknown as { AudioWorkletNode: unknown }).AudioWorkletNode = MockAudioWorkletNode
})

vi.mock('../../../app/router', () => ({
  default: { navigate: vi.fn(), state: { location: { pathname: '/' } } }
}))

import { MAESTRO_USER_ID } from '../../music/lib/music'
import { modalBannerFor, ProfileModalContent } from './UserProfileModal'

describe('modalBannerFor', () => {
  it('devolve o banner do Maestro quando não há banner próprio', () => {
    expect(modalBannerFor(null, true, MAESTRO_USER_ID, true)).toBeTruthy()
    expect(modalBannerFor(null, false, 'u2', true)).toBeNull()
  })

  it('usa o banner próprio quando presente', () => {
    expect(modalBannerFor('https://cdn.example/banner.png', false, 'u2', true)).toBe(
      'https://cdn.example/banner.png'
    )
  })
})

describe('ProfileModalContent', () => {
  it('renderiza coluna de identidade e abas Sobre mim / Servidores em comum / Amigos em comum', () => {
    const html = renderToStaticMarkup(
      <ProfileModalContent
        target={{ userId: 'u2', name: 'Fake', username: 'fake', initialTab: 'about' }}
        close={vi.fn()}
        titleId="profile-title"
      />
    )
    expect(html).toContain('Perfil de Fake')
    expect(html).toContain('Sobre mim')
    expect(html).toContain('Servidores em comum')
    expect(html).toContain('Amigos em comum')
  })

  it('renderiza a aba de servidores em comum quando initialTab é servers', () => {
    const html = renderToStaticMarkup(
      <ProfileModalContent
        target={{ userId: 'u2', name: 'Fake', username: 'fake', initialTab: 'servers' }}
        close={vi.fn()}
        titleId="profile-title"
      />
    )
    expect(html).toContain('Servidores em comum')
  })

  it('renderiza a aba de amigos em comum quando initialTab é friends', () => {
    const html = renderToStaticMarkup(
      <ProfileModalContent
        target={{ userId: 'u2', name: 'Fake', username: 'fake', initialTab: 'friends' }}
        close={vi.fn()}
        titleId="profile-title"
      />
    )
    expect(html).toContain('Amigos em comum')
  })
})
