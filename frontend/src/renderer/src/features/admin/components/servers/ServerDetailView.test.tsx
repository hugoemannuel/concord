import { describe, expect, it } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router-dom'
import type { ServerDetail } from '../../api/admin'
import { ServerDetailView } from './ServerDetailView'

const server = (over: Partial<ServerDetail> = {}): ServerDetail => ({
  id: 's1',
  name: 'Clube',
  icon_url: '',
  owner: { id: 'u1', username: 'ana', display_name: 'Ana', avatar_url: '' },
  members: 150,
  level: null,
  created_at: '2026-01-01T12:00:00Z',
  channels: [
    { id: 'c1', name: 'geral', type: 'text' },
    { id: 'c2', name: 'Sala', type: 'voice' }
  ],
  members_list: [
    {
      id: 'u2',
      username: 'bia',
      display_name: 'Bia',
      avatar_url: '',
      joined_at: '2026-02-01T12:00:00Z'
    }
  ],
  invites_pending: 2,
  has_invite_link: true,
  ...over
})

const render = (s: ServerDetail): string =>
  renderToStaticMarkup(
    <MemoryRouter>
      <ServerDetailView server={s} />
    </MemoryRouter>
  )

describe('ServerDetailView', () => {
  it('dono e membros levam à conta na aba Usuários', () => {
    const html = render(server())
    expect(html).toContain('href="/admin/usuarios?conta=u1"')
    expect(html).toContain('href="/admin/usuarios?conta=u2"')
    expect(html).toMatch(/entrou em \d\d\/\d\d\/2026/)
  })
  it('números, canais com o tipo e a lista cortada', () => {
    const html = render(server())
    expect(html).toContain('Sem nível')
    expect(html).toContain('>Tem<')
    expect(html).toContain('geral')
    expect(html).toContain('· texto')
    expect(html).toContain('· voz')
    expect(html).toContain('Mostrando os 1 primeiros.')
  })
  it('listas nulas (vazias no Go) não quebram', () => {
    const html = render(
      server({ channels: null, members_list: null, members: 0, level: 2, has_invite_link: false })
    )
    expect(html).toContain('Nível 2')
    expect(html).toContain('Não tem')
    expect(html).not.toContain('Mostrando os')
  })
})
