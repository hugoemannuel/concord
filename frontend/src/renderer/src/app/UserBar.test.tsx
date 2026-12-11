import { afterEach, describe, expect, it, vi } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'

const callState = vi.hoisted(() => ({
  status: 'idle' as 'idle' | 'active',
  muted: false,
  deafened: false,
  canSpeak: true,
  speakingIds: [] as string[]
}))

const userState = vi.hoisted(() => ({
  user: {
    id: 'u1',
    username: 'ana',
    display_name: 'Ana',
    email: 'a@x.com',
    status: 'online' as const,
    avatar_decoration_url: '/api/decorations/a_fumaca_neon?v=3',
    created_at: '',
    updated_at: ''
  }
}))

// O atalho da atividade tem o próprio teste (puxa os stores da detecção).
vi.mock('../features/activity/components/ActivityQuickMenu', () => ({ ActivityQuickButton: () => null }))
vi.mock('../features/auth/store/authStore', () => ({
  useAuthStore: (sel: (s: typeof userState) => unknown) => sel(userState)
}))
vi.mock('../features/call/store/callStore', () => ({
  useCallStore: (sel: (s: typeof callState & { toggleMute: () => void; toggleDeafen: () => void }) => unknown) =>
    sel({ ...callState, toggleMute: vi.fn(), toggleDeafen: vi.fn() })
}))
vi.mock('../features/settings/store/settingsStore', () => ({
  useSettingsStore: (sel: (s: { openSettings: () => void }) => unknown) =>
    sel({ openSettings: vi.fn() })
}))
vi.mock('../features/activity/store/presenceActivityStore', () => ({
  useActivity: () => null
}))
vi.mock('../shared/ui/Avatar', () => ({
  default: (p: { animate?: string; speaking?: boolean; decorationUrl?: string | null }) => (
    <span
      data-avatar
      data-animate={p.animate ?? ''}
      data-speaking={String(Boolean(p.speaking))}
      data-decoration={p.decorationUrl ?? ''}
    />
  )
}))
vi.mock('../features/profile/components/StyledName', () => ({
  default: ({ name }: { name: string }) => <b>{name}</b>
}))
vi.mock('../features/call/components/AudioDeviceMenu', () => ({
  default: () => <div data-device-menu />
}))

import UserBar from './UserBar'

afterEach(() => {
  callState.status = 'idle'
  callState.muted = false
  callState.deafened = false
  callState.canSpeak = true
  callState.speakingIds = []
})

describe('UserBar', () => {
  it('fora de chamada mantém avatar/moldura em hover e oculta controles de áudio', () => {
    const html = renderToStaticMarkup(<UserBar />)
    expect(html).toContain('data-animate="hover"')
    expect(html).toContain('data-speaking="false"')
    expect(html).toContain('data-decoration="/api/decorations/a_fumaca_neon?v=3"')
    expect(html).not.toContain('Silenciar Microfone')
    expect(html).toContain('Configurações do usuário')
  })

  it('falando em chamada anima avatar e mostra controles ativos', () => {
    callState.status = 'active'
    callState.speakingIds = ['u1']
    const html = renderToStaticMarkup(<UserBar />)
    expect(html).toContain('data-animate="always"')
    expect(html).toContain('data-speaking="true"')
    expect(html).toContain('Silenciar Microfone')
    expect(html).toContain('Silenciar Audio')
  })

  it('mutado e sem permissão de fala exibe estado desligado e título explicativo', () => {
    callState.status = 'active'
    callState.muted = true
    callState.deafened = true
    callState.canSpeak = false
    const html = renderToStaticMarkup(<UserBar />)
    expect(html).toContain('data-animate="hover"')
    expect(html).toContain('Ativar Microfone')
    expect(html).toContain('Ativar Audio')
    expect(html).toContain('Você não pode falar neste canal')
  })
})
