import { describe, expect, it } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router-dom'
import Login, { LoginErrorBanner, RegisterInvite } from './Login'
import ForgotPassword, { ForgotPasswordSent } from './ForgotPassword'
import ResetPassword from './ResetPassword'
import VerifyEmail, { VerifyResult } from './VerifyEmail'
import { AuthBanner, AuthField } from '../components/AuthParts'
import { authInputClass } from '../lib/authScene'
import { RegisterActions, RegisterHeader } from '../components/RegisterSteps'

type Entry = string | { pathname: string; search?: string; state?: unknown }

const at = (entry: Entry, page: React.JSX.Element): string =>
  renderToStaticMarkup(<MemoryRouter initialEntries={[entry]}>{page}</MemoryRouter>)

describe('Login', () => {
  it('cena da porta: luminária, bilhete, campos e os dois caminhos', () => {
    const html = at('/login', <Login />)
    expect(html).toContain('auth-night')
    expect(html).toContain('deixei a luz acesa pra você')
    expect(html).toContain('E-mail ou nome de usuário')
    expect(html).toContain('Esqueci a senha')
    expect(html).toContain('href="/register"')
    expect(html).toContain('Com seu e-mail ou nome de usuário.')
  })

  it('vindo de convite: o texto pede pra entrar e o "criar conta" leva o convite', () => {
    const html = at({ pathname: '/login', search: '?convite=K7P2' }, <Login />)
    expect(html).toContain('Entre pra aceitar o convite.')
    expect(html).toContain('convite=K7P2')
  })

  it('vindo do pedido de um programa: explica e o "criar conta" leva o pedido', () => {
    const search = `?voltar=${encodeURIComponent('/autorizar?client_id=abc')}`
    const html = at({ pathname: '/login', search }, <Login />)
    expect(html).toContain('Entre pra responder ao programa que quer usar a sua conta.')
    expect(html).toContain('/register?voltar=%2Fautorizar%3Fclient_id%3Dabc')
  })

  it('mostra o aviso deixado pela tela anterior (senha trocada)', () => {
    const html = at({ pathname: '/login', state: { notice: 'Senha trocada!' } }, <Login />)
    expect(html).toContain('Senha trocada!')
    expect(html).toContain('role="status"')
  })
})

describe('RegisterInvite', () => {
  it('discreto ao abrir a tela; cheio quando o login não bate (gente nova tentando entrar)', () => {
    const calm = at('/', <RegisterInvite to="/register?convite=K7" highlight={false} />)
    const loud = at('/', <RegisterInvite to="/register?convite=K7" highlight />)
    for (const html of [calm, loud]) {
      expect(html).toContain('Primeira vez aqui?')
      expect(html).toMatch(/href="\/register\?convite=K7"[^>]*>Criar conta</)
    }
    expect(calm).not.toContain('bg-brand')
    expect(loud).toContain('bg-brand')
  })
})

describe('LoginErrorBanner', () => {
  it('nada sem erro', () => {
    expect(at('/', <LoginErrorBanner error={null} />)).toBe('')
  })

  it('401 não diz qual dos dois está errado', () => {
    const html = at('/', <LoginErrorBanner error={{ kind: 'invalid' }} />)
    expect(html).toContain('E-mail, usuário ou senha não conferem.')
    expect(html).toContain('role="alert"')
  })

  it('erro de rede mostra a mensagem e, offline, os detalhes da conexão', () => {
    const online = at(
      '/',
      <LoginErrorBanner error={{ kind: 'error', message: 'Falhou', offline: false }} />
    )
    expect(online).toContain('Falhou')
    const offline = at(
      '/',
      <LoginErrorBanner error={{ kind: 'error', message: 'Sem rede', offline: true }} />
    )
    expect(offline.length).toBeGreaterThan(online.length)
  })
})

describe('AuthField e AuthBanner', () => {
  it('erro embaixo do campo, ligado por aria-describedby, e o olho na senha', () => {
    const html = at(
      '/',
      <AuthField id="s" label="Senha" type="password" reveal error="Curta demais." />
    )
    expect(html).toContain('aria-invalid="true"')
    expect(html).toContain('aria-describedby="s-nota"')
    expect(html).toContain('Curta demais.')
    expect(html).toContain('aria-label="Mostrar senha"')
  })

  it('ajuda quando não há erro; prefixo "@" no usuário', () => {
    const html = at('/', <AuthField id="u" label="Usuário" prefix="@" help="Letras e números." />)
    expect(html).toContain('Letras e números.')
    expect(html).toContain('>@<')
    expect(html).not.toContain('aria-invalid')
  })

  it('sem ajuda nem erro, sem nota', () => {
    expect(at('/', <AuthField id="x" label="X" invalid />)).not.toContain('x-nota')
  })

  it('classes do input', () => {
    expect(authInputClass(false, false, false)).toBe('glass-input')
    expect(authInputClass(true, true, true)).toBe('glass-input pl-8 pr-12 border-danger')
  })

  it('banner de sucesso é status; o de erro é alerta', () => {
    expect(at('/', <AuthBanner tone="success">ok</AuthBanner>)).toContain('role="status"')
    expect(at('/', <AuthBanner tone="error">ruim</AuthBanner>)).toContain('role="alert"')
  })
})

describe('cadastro: topo e rodapé', () => {
  it('passo 1 volta ao login e oferece "Entrar"', () => {
    const top = at('/', <RegisterHeader step={1} loginPath="/login" onBack={() => {}} />)
    expect(top).toContain('aria-label="Voltar para o login"')
    expect(top).toContain('Passo 1 de 3')
    const foot = at(
      '/',
      <RegisterActions step={1} loading={false} loginPath="/login" onSkip={() => {}} />
    )
    expect(foot).toContain('Continuar')
    expect(foot).toContain('Já tem conta?')
  })

  it('passo 3 cria a conta e deixa pular o aniversário', () => {
    const top = at('/', <RegisterHeader step={3} loginPath="/login" onBack={() => {}} />)
    expect(top).toContain('aria-label="Voltar"')
    const foot = at(
      '/',
      <RegisterActions step={3} loading={false} loginPath="/login" onSkip={() => {}} />
    )
    expect(foot).toContain('Criar conta')
    expect(foot).toContain('Pular e criar sem aniversário')
    expect(foot).not.toContain('Já tem conta?')
  })
})

describe('senha esquecida', () => {
  it('pede o e-mail', () => {
    const html = at('/forgot-password', <ForgotPassword />)
    expect(html).toContain('Mandar link')
    expect(html).toContain('acontece com todo mundo')
  })

  it('link enviado: o e-mail, o reenviar travado na contagem e "usar outro"', () => {
    const html = at(
      '/',
      <ForgotPasswordSent
        email="nico@email.com"
        onResend={async () => {}}
        onOtherEmail={() => {}}
      />
    )
    expect(html).toContain('nico@email.com')
    expect(html).toContain('Reenviar em 0:45')
    expect(html).toContain('Usar outro e-mail')
  })
})

describe('senha nova', () => {
  it('com token: um campo só, sem "confirmar senha"', () => {
    const html = at({ pathname: '/reset-password', search: '?token=abc' }, <ResetPassword />)
    expect(html).toContain('Senha nova')
    expect(html).not.toContain('Confirmar')
    expect(html).toContain('Salvar senha nova')
  })

  it('sem token: pede outro link', () => {
    const html = at('/reset-password', <ResetPassword />)
    expect(html).toContain('Pedir novo link')
  })
})

describe('confirmação de e-mail', () => {
  it('com token começa confirmando; sem token, link inválido', () => {
    expect(at({ pathname: '/verify-email', search: '?token=abc' }, <VerifyEmail />)).toContain(
      'Confirmando seu '
    )
    expect(at('/verify-email', <VerifyEmail />)).toContain('Este link é inválido ou expirou.')
  })

  it('confirmado: envelope com selo e o botão conforme a sessão', () => {
    const in_ = at('/', <VerifyResult state={{ kind: 'ok' }} home="/" authed />)
    expect(in_).toContain('confirmado')
    expect(in_).toContain('Abrir a Salinha')
    const out = at('/', <VerifyResult state={{ kind: 'ok' }} home="/login" authed={false} />)
    expect(out).toContain('Entrar')
  })

  it('erro: volta ao app ou ao login', () => {
    const err = { kind: 'error' as const, message: 'Expirou.' }
    expect(at('/', <VerifyResult state={err} home="/" authed />)).toContain(
      'Voltar ao app e reenviar o e-mail'
    )
    expect(at('/', <VerifyResult state={err} home="/login" authed={false} />)).toContain(
      'Ir para o login'
    )
  })
})
