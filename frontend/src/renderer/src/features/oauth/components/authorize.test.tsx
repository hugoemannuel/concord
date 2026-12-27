import { describe, expect, it, vi } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router-dom'

vi.mock('../../profile/store/meActions', () => ({ logoutAndReset: vi.fn() }))

import type { Proposal } from '../api/authorization'
import type { AuthorizationView } from '../store/authorizationStore'
import type { User } from '../../auth/store/authStore'
import AuthorizeCard from './AuthorizeCard'
import SignInFirst from './SignInFirst'
import type { AuthorizeRequest } from '../lib/authorizeRequest'
import AuthorizePage from '../pages/AuthorizePage'

const ME = { id: 'u1', username: 'ana', display_name: 'Ana Lima' } as User
const PROPOSAL: Proposal = {
  client: { name: 'Claude', host: 'claude.ai' },
  redirect: { host: 'claude.ai', kind: 'web' },
  scopes: [
    { id: 'perfil.ler', summary: 'Ver o seu perfil' },
    { id: 'mensagens.ler', summary: 'Ler e buscar as mensagens que você vê' }
  ]
}

const card = (view: AuthorizationView, over: object = {}): string =>
  renderToStaticMarkup(
    <MemoryRouter>
      <AuthorizeCard
        view={view}
        user={ME}
        granted={['perfil.ler', 'mensagens.ler']}
        sending={null}
        notice={null}
        web
        onToggle={() => {}}
        onDecide={() => {}}
        onRetry={() => {}}
        onSwitchAccount={() => {}}
        {...over}
      />
    </MemoryRouter>
  )

const ready = (over: Partial<Proposal> = {}, props: object = {}): string =>
  card({ kind: 'ready', proposal: { ...PROPOSAL, ...over } }, props)

const button = (html: string, label: string): string =>
  html.split('<button').find((b) => b.includes(label)) ?? ''

describe('pedido de um programa', () => {
  it('diz quem pede, para onde volta, em qual conta e o que vai poder fazer', () => {
    const html = ready()
    expect(html).toContain('Ligar ')
    expect(html).toContain('<bdi>Claude</bdi>')
    expect(html).toContain('A Salinha conferiu')
    expect(html).toContain('claude.ai')
    expect(html).toContain('Ana Lima')
    expect(html).toContain('@ana')
    expect(html).toContain('Trocar de conta')
    expect(html).toContain('Ver o seu perfil')
    expect(html.match(/type="checkbox"[^>]*checked/g)).toHaveLength(2)
    expect(html).toContain('Autorizar')
    expect(html).toContain('Recusar')
    expect(html).toContain('Configurações &gt; IA (MCP)')
  })

  it('sem domínio conferido avisa que ninguém garante quem é', () => {
    const html = ready({ client: { name: 'Claude', host: '' } })
    expect(html).toContain('A Salinha não conferiu quem é este programa.')
    expect(html).not.toContain('A Salinha conferiu')
  })

  it('programa neste computador: só continua quem acabou de ligá-lo', () => {
    const html = ready({ redirect: { host: 'localhost:3118', kind: 'loopback' } })
    expect(html).toContain('O pedido veio de um programa neste computador.')
    expect(html).toContain('Só continue se você acabou de ligar esse programa.')
  })

  it('programa instalado: diz qual abre', () => {
    const html = ready({ redirect: { host: 'cursor', kind: 'app' } })
    expect(html).toContain('Depois, abre o programa')
    expect(html).toContain('cursor')
  })

  it('o que vem do programa é só texto', () => {
    const html = ready({ client: { name: '<img src=x onerror=alert(1)>', host: '' } })
    expect(html).not.toContain('<img src=x')
    expect(html).toContain('&lt;img src=x')
    expect(ready({ client: { name: '', host: '' } })).toContain('Programa sem nome')
  })

  it('nenhuma permissão marcada trava só o Autorizar, e diz por quê', () => {
    const html = ready({}, { granted: [] })
    expect(button(html, 'Autorizar')).toContain('disabled=""')
    expect(button(html, 'Recusar')).not.toContain('disabled=""')
    expect(html).toContain('Marque pelo menos uma permissão para autorizar.')
  })

  it('enviando trava tudo', () => {
    const html = ready({}, { sending: 'approve' })
    expect(button(html, 'Autorizar')).toContain('aria-busy="true"')
    expect(button(html, 'Recusar')).toContain('disabled=""')
    expect(html.match(/type="checkbox"[^>]*disabled/g)).toHaveLength(2)
    expect(button(html, 'Trocar de conta')).toContain('disabled=""')
  })

  it('a decisão não chegou: aviso em role=alert', () => {
    expect(ready({}, { notice: 'Sem rede.' })).toMatch(/role="alert"[^>]*>Sem rede\./)
  })
})

describe('os outros estados', () => {
  it('carregando', () => {
    expect(card({ kind: 'loading' })).toContain('Conferindo o pedido…')
  })

  it('erro com volta oferece o botão; sem volta, não', () => {
    const base = { kind: 'error', message: 'Não vale.', retry: false } as const
    const back = card({ ...base, returnUrl: 'https://claude.ai/cb' })
    expect(back).toContain('Não vale.')
    expect(back).toContain('Voltar para o programa')
    expect(back).not.toContain('Tentar de novo')
    const none = card({ ...base, returnUrl: null })
    expect(none).not.toContain('Voltar para o programa')
    expect(none).toContain('Ir para a Salinha')
    expect(card({ ...base, returnUrl: null, retry: true })).toContain('Tentar de novo')
  })

  it('depois de decidir: no navegador, fechar a aba; no aplicativo, voltar para a Salinha', () => {
    const done = { kind: 'done', approved: true, returned: true } as const
    const web = card(done)
    expect(web).toContain('Programa ligado')
    expect(web).toContain('Pode fechar esta aba.')
    const app = card(done, { web: false })
    expect(app).not.toContain('aba')
    expect(app).toContain('Ir para a Salinha')
    expect(card({ ...done, approved: false })).toContain('Pedido recusado')
    expect(card({ ...done, returned: false })).toContain('Comece de novo por ele.')
  })
})

describe('sem login', () => {
  const request = { client_id: 'abc' } as AuthorizeRequest
  const render = (computer: boolean): string =>
    renderToStaticMarkup(
      <MemoryRouter>
        <SignInFirst request={request} computer={computer} />
      </MemoryRouter>
    )

  it('num computador deixa escolher entre o aplicativo e o navegador, sem perder o pedido', () => {
    const html = render(true)
    expect(html).toContain('Abrir no aplicativo')
    expect(html).toContain('Entrar pelo navegador')
    expect(html).toContain('/login?voltar=%2Fautorizar%3Fclient_id%3Dabc')
  })

  it('no celular (e no aplicativo) vai direto para o login', () => {
    expect(render(false)).toBe('')
  })

  it('link sem o programa: explica, sem pedir login', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter initialEntries={['/autorizar?state=x']}>
        <AuthorizePage />
      </MemoryRouter>
    )
    expect(html).toContain('Este link está incompleto.')
  })
})
