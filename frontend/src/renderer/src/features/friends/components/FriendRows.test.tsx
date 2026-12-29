import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'

vi.hoisted(() => {
  class MockAudioWorkletNode {}
  ;(globalThis as unknown as { AudioWorkletNode: unknown }).AudioWorkletNode = MockAudioWorkletNode
})

vi.mock('../../../app/router', () => ({
  default: { navigate: vi.fn(), state: { location: { pathname: '/' } } }
}))

const { PendingRow } = await import('./FriendRows')

const incomingRequest = {
  user_id: 'u-in',
  username: 'dean',
  display_name: 'Dean',
  direction: 'incoming' as const,
  created_at: '2026-12-28T00:00:00Z'
}

const outgoingRequest = {
  user_id: 'u-out',
  username: 'bia',
  display_name: 'Bia',
  direction: 'outgoing' as const,
  created_at: '2026-12-28T00:00:00Z'
}

describe('PendingRow', () => {
  it('pedido recebido tem botão para ver perfil ao lado de aceitar e recusar', () => {
    const html = renderToStaticMarkup(<PendingRow request={incomingRequest} />)
    expect(html).toContain('aria-label="Ver perfil"')
    expect(html).toContain('aria-label="Aceitar"')
    expect(html).toContain('aria-label="Recusar"')
    expect(html).toContain('role="button"')
  })

  it('pedido enviado tem botão para ver perfil ao lado de cancelar', () => {
    const html = renderToStaticMarkup(<PendingRow request={outgoingRequest} />)
    expect(html).toContain('aria-label="Ver perfil"')
    expect(html).toContain('aria-label="Cancelar"')
    expect(html).not.toContain('aria-label="Aceitar"')
    expect(html).toContain('role="button"')
  })
})
