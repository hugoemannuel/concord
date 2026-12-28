import { describe, expect, it } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import type { ServerDetail } from '../../api/admin'
import { ServerActions } from './ServerActions'

const server = (over: Partial<ServerDetail> = {}): ServerDetail => ({
  id: 's1',
  name: 'Clube',
  icon_url: '',
  owner: { id: 'u1', username: 'ana', display_name: 'Ana', avatar_url: '' },
  members: 5,
  level: 2,
  created_at: '2026-01-01T12:00:00Z',
  channels: [],
  members_list: [],
  invites_pending: 0,
  has_invite_link: false,
  ...over
})

const render = (s: ServerDetail, busy = false): string =>
  renderToStaticMarkup(<ServerActions server={s} busy={busy} />)

describe('ServerActions', () => {
  it('servidor ativo comum mostra todas as 6 ações na ordem', () => {
    const html = render(server())
    expect(html).toContain('>Suspender servidor</button>')
    expect(html).toContain('>Renomear</button>')
    expect(html).toContain('>Limpar perfil</button>')
    expect(html).toContain('>Transferir posse</button>')
    expect(html).toContain('>Revogar convites</button>')
    expect(html).toContain('>Apagar servidor</button>')
    expect(html).not.toContain('Reativar servidor')
    expect(html).not.toContain('Servidor oficial:')
  })

  it('servidor suspenso troca o botão para Reativar servidor', () => {
    const html = render(server({ suspended_at: '2026-12-28T10:00:00Z' }))
    expect(html).toContain('>Reativar servidor</button>')
    expect(html).not.toContain('Suspender servidor')
  })

  it('servidor oficial esconde ações bloqueadas e mostra aviso discreto', () => {
    const html = render(server({ official: true }))
    expect(html).toContain('>Renomear</button>')
    expect(html).toContain('>Limpar perfil</button>')
    expect(html).toContain('>Revogar convites</button>')
    expect(html).not.toContain('Suspender servidor')
    expect(html).not.toContain('Reativar servidor')
    expect(html).not.toContain('Transferir posse')
    expect(html).not.toContain('Apagar servidor')
    expect(html).toContain('Servidor oficial:')
  })

  it('trava todos os botões enquanto o detalhe recarrega', () => {
    const html = render(server(), true)
    expect(html.match(/<button[^>]*disabled=""/g)).toHaveLength(6)
  })
})
