import { beforeEach, describe, expect, it, vi } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'

const h = vi.hoisted(() => ({
  servers: { currentServer: null as { id: string } | null, channels: [] as unknown[] },
  names: { nameOf: () => 'Guardado' as string | null, fetchedAt: {} as Record<string, number> }
}))
vi.mock('../../servers/store/serverStore', () => ({
  useServerStore: (select: (s: unknown) => unknown) => select(h.servers)
}))
vi.mock('../../servers/store/channelNameStore', () => ({
  useChannelNameStore: (select: (s: unknown) => unknown) => select(h.names)
}))
vi.mock('../../servers/api/channels', () => ({ listChannels: vi.fn() }))

const { useCallChannelName } = await import('./useCallChannelName')

function Name({ server, channel }: { server: string | null; channel: string | null }): string {
  return useCallChannelName(server, channel) ?? 'sem nome'
}
const shown = (server: string | null, channel: string | null): string =>
  renderToStaticMarkup(<Name server={server} channel={channel} />)

beforeEach(() => {
  h.servers.currentServer = { id: 's1' }
  h.servers.channels = [{ id: 'c1', server_id: 's1', name: 'Papo' }]
})

describe('useCallChannelName', () => {
  it('servidor da call aberto: o nome da lista dele', () => {
    expect(shown('s1', 'c1')).toBe('Papo')
  })

  it('outro servidor aberto (ou nenhum): o nome guardado', () => {
    expect(shown('s2', 'c9')).toBe('Guardado')
    h.servers.currentServer = null
    expect(shown('s1', 'c1')).toBe('Guardado')
  })

  it('fora de call: sem nome', () => {
    expect(shown(null, null)).toBe('sem nome')
    expect(shown('s2', null)).toBe('sem nome')
  })
})
