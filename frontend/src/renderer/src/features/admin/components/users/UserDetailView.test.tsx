import { describe, expect, it } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router-dom'
import type { UserDetail } from '../../api/admin'
import { UserDetailView } from './UserDetailView'

const user = (over: Partial<UserDetail> = {}): UserDetail => ({
  id: 'u1',
  username: 'bruno',
  display_name: 'Bruno',
  avatar_url: '',
  email: 'b@x.com',
  email_verified_at: null,
  created_at: '2026-01-01T12:00:00Z',
  suspended_at: null,
  removed: false,
  is_bot: false,
  team: false,
  founder: false,
  online: true,
  servers: [{ id: 's1', name: 'Clube', owner: true }],
  servers_total: 3,
  badges: [{ category: 'mensagens', tier: 2, name: 'Mensagens: Tagarela' }],
  last_device: null,
  ...over
})

const render = (u: UserDetail): string =>
  renderToStaticMarkup(
    <MemoryRouter>
      <UserDetailView user={u} now={new Date('2026-12-14T12:00:00Z')} />
    </MemoryRouter>
  )

describe('UserDetailView', () => {
  it('os campos da conta', () => {
    const html = render(user())
    expect(html).toContain('b@x.com (por confirmar)')
    expect(html).toContain('aria-label="Copiar id"')
    expect(html).toContain('Sem registro nos últimos 14 dias')
    expect(html).toContain('Mensagens: Tagarela')
    expect(html).not.toContain('nível 2')
  })
  it('servidores com link, dono e "e mais N"', () => {
    const html = render(user())
    expect(html).toContain('href="/admin/servidores?servidor=s1"')
    expect(html).toContain('· dono')
    expect(html).toContain('e mais 2')
  })
  it('sem servidores nem badges', () => {
    const html = render(user({ servers: null, servers_total: 0, badges: null }))
    expect(html).toContain('Nenhum')
    expect(html).toContain('Nenhuma')
  })
  it('exibe bio, nota e frase do digitando quando preenchidos em profile', () => {
    const html = render(
      user({
        profile: {
          has_avatar: true,
          has_banner: false,
          bio: 'Desenvolvedor',
          status_text: 'No café',
          typing_phrase: 'escrevendo um livro'
        }
      })
    )
    expect(html).toContain('>Bio</dt>')
    expect(html).toContain('Desenvolvedor')
    expect(html).toContain('>Nota</dt>')
    expect(html).toContain('No café')
    expect(html).toContain('Frase do &quot;digitando&quot;')
    expect(html).toContain('escrevendo um livro')
  })
  it('não exibe linhas de perfil quando profile está ausente ou vazio', () => {
    const html = render(
      user({
        profile: {
          has_avatar: true,
          has_banner: true,
          bio: '   ',
          status_text: '',
          typing_phrase: ''
        }
      })
    )
    expect(html).not.toContain('>Bio</dt>')
    expect(html).not.toContain('>Nota</dt>')
    expect(html).not.toContain('Frase do')
  })
})
