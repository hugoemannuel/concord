import { fireEvent, render, screen, waitFor } from '@testing-library/react-native'
import { StyleSheet } from 'react-native'
import { night } from '../../../shared/theme/tokens'
import type { AuthDeps } from '../lib/authFlow'
import { useAuthStore } from '../store/authStore'
import { ForgotPasswordForm } from './ForgotPasswordForm'
import { LoginForm } from './LoginForm'
import { RegisterForm } from './RegisterForm'

jest.mock('../lib/secureTokens')

const ME = { id: 'u1', username: 'ana', display_name: 'Ana', email: 'a@b.co' }
const httpError = (status: number) => Object.assign(new Error('x'), { status })

function deps(over: Partial<AuthDeps> = {}): AuthDeps {
  return {
    login: jest.fn().mockResolvedValue({ access_token: 'a', refresh_token: 'r' }),
    register: jest.fn().mockResolvedValue({ access_token: 'a', refresh_token: 'r' }),
    forgotPassword: jest.fn().mockResolvedValue(undefined),
    getMe: jest.fn().mockResolvedValue(ME),
    signIn: jest.fn().mockResolvedValue(undefined),
    setUser: jest.fn(),
    ...over
  }
}

const type = (label: string, text: string) => fireEvent.changeText(screen.getByLabelText(label), text)
const press = (name: string) => fireEvent.press(screen.getByRole('button', { name }))

describe('LoginForm', () => {
  beforeEach(() => useAuthStore.setState(useAuthStore.getInitialState(), true))

  it('vazio: mostra o erro sob cada campo e não chama o servidor', async () => {
    const d = deps()
    await render(<LoginForm deps={d} onRegister={() => {}} onForgotPassword={() => {}} />)
    await press('Entrar')
    expect(screen.getByText('Informe seu e-mail ou nome de usuário.')).toBeOnTheScreen()
    expect(screen.getByText('Informe sua senha.')).toBeOnTheScreen()
    expect(d.login).not.toHaveBeenCalled()
  })

  it('preenchido: envia o login e entra', async () => {
    const d = deps()
    await render(<LoginForm deps={d} onRegister={() => {}} onForgotPassword={() => {}} />)
    await type('E-mail ou nome de usuário', ' ana ')
    await type('Senha', 'segredo')
    await press('Entrar')
    await waitFor(() => expect(d.signIn).toHaveBeenCalled())
    expect(d.login).toHaveBeenCalledWith({ login: 'ana', email: 'ana', password: 'segredo' })
  })

  it('401: um aviso só, sem dizer qual dos dois está errado', async () => {
    const d = deps({ login: jest.fn().mockRejectedValue(httpError(401)) })
    await render(<LoginForm deps={d} onRegister={() => {}} onForgotPassword={() => {}} />)
    await type('E-mail ou nome de usuário', 'ana')
    await type('Senha', 'errada')
    await press('Entrar')
    expect(await screen.findByText('E-mail, usuário ou senha não conferem. Confira e tente de novo.')).toBeOnTheScreen()
  })

  it('login que não bate: "Criar conta" ganha destaque; outro erro, não', async () => {
    const filled = () => {
      const { backgroundColor } = StyleSheet.flatten(screen.getByRole('button', { name: 'Criar conta' }).props.style)
      return backgroundColor === night.frame
    }
    const login = jest.fn().mockRejectedValueOnce(httpError(401)).mockRejectedValueOnce(httpError(500))
    const onRegister = jest.fn()
    await render(<LoginForm deps={deps({ login })} onRegister={onRegister} onForgotPassword={() => {}} />)
    expect(filled()).toBe(false)
    await type('E-mail ou nome de usuário', 'ana')
    await type('Senha', 'errada')
    await press('Entrar')
    await waitFor(() => expect(filled()).toBe(true))
    await press('Criar conta')
    expect(onRegister).toHaveBeenCalled()
    await press('Entrar')
    await waitFor(() => expect(login).toHaveBeenCalledTimes(2))
    await waitFor(() => expect(filled()).toBe(false))
  })

  it('durante o envio o botão fica desativado', async () => {
    let finish: (v: unknown) => void = () => {}
    const d = deps({ login: jest.fn().mockReturnValue(new Promise((r) => (finish = r))) })
    await render(<LoginForm deps={d} onRegister={() => {}} onForgotPassword={() => {}} />)
    await type('E-mail ou nome de usuário', 'ana')
    await type('Senha', 'x')
    const pressing = press('Entrar') // só termina quando o login responde
    await waitFor(() => expect(screen.getByRole('button', { name: 'Entrar' })).toBeDisabled())
    finish({ access_token: 'a', refresh_token: 'r' })
    await pressing
    await waitFor(() => expect(d.signIn).toHaveBeenCalled())
  })

  it('mostra o aviso "Sua sessão expirou"', async () => {
    useAuthStore.setState({ notice: 'Sua sessão expirou' })
    await render(<LoginForm deps={deps()} onRegister={() => {}} onForgotPassword={() => {}} />)
    expect(screen.getByText('Sua sessão expirou')).toBeOnTheScreen()
  })

  it('links: criar conta e esqueci a senha', async () => {
    const onRegister = jest.fn()
    const onForgotPassword = jest.fn()
    await render(<LoginForm deps={deps()} onRegister={onRegister} onForgotPassword={onForgotPassword} />)
    await press('Criar conta')
    await press('Esqueci a senha')
    expect(onRegister).toHaveBeenCalled()
    expect(onForgotPassword).toHaveBeenCalled()
  })
})

describe('RegisterForm', () => {
  async function step1() {
    await type('Nome de exibição', 'Ana')
    await type('Nome de usuário', 'ana_1')
    await press('Continuar')
  }
  async function step2() {
    await type('E-mail', 'a@b.co')
    await type('Senha', 'senha-forte-123')
    await press('Continuar')
  }

  it('passo 1 vazio: erros por campo, não avança', async () => {
    await render(<RegisterForm deps={deps()} onLogin={() => {}} />)
    await press('Continuar')
    expect(screen.getByText('Informe seu nome de exibição.')).toBeOnTheScreen()
    expect(screen.queryByLabelText('E-mail')).toBeNull()
  })

  it('a prévia do chat mostra o nome enquanto digita', async () => {
    await render(<RegisterForm deps={deps()} onLogin={() => {}} />)
    await type('Nome de exibição', 'Ana')
    expect(screen.getByText('Assim você aparece no chat')).toBeOnTheScreen()
    expect(screen.getByText(/Ana/)).toBeOnTheScreen()
  })

  it('três passos, sem "confirmar senha"; cria a conta e só entra em "Abrir a Salinha"', async () => {
    const d = deps()
    await render(<RegisterForm deps={d} onLogin={() => {}} />)
    await step1()
    expect(screen.queryByLabelText('Confirmar senha')).toBeNull()
    await step2()
    await press('Pular e criar sem aniversário')
    expect(await screen.findByText('Falta confirmar seu e-mail')).toBeOnTheScreen()
    expect(d.register).toHaveBeenCalledWith({
      username: 'ana_1',
      display_name: 'Ana',
      email: 'a@b.co',
      password: 'senha-forte-123'
    })
    expect(d.signIn).not.toHaveBeenCalled()
    await press('Abrir a Salinha')
    await waitFor(() => expect(d.signIn).toHaveBeenCalled())
  })

  it('voltar: do passo 2 ao 1; do passo 1 ao login', async () => {
    const onLogin = jest.fn()
    await render(<RegisterForm deps={deps()} onLogin={onLogin} />)
    await step1()
    await press('Voltar')
    expect(screen.getByLabelText('Nome de exibição')).toBeOnTheScreen()
    await press('Voltar pro login')
    expect(onLogin).toHaveBeenCalled()
  })

  it('409: volta ao passo 1 com o aviso de em uso', async () => {
    const d = deps({ register: jest.fn().mockRejectedValue(httpError(409)) })
    await render(<RegisterForm deps={d} onLogin={() => {}} />)
    await step1()
    await step2()
    await press('Criar conta')
    expect(await screen.findAllByText('Nome de usuário ou e-mail já em uso.')).toHaveLength(1)
    expect(screen.getByLabelText('Nome de usuário')).toBeOnTheScreen()
  })

  it('erro do servidor: aviso na folha, fica no passo 3', async () => {
    const d = deps({ register: jest.fn().mockRejectedValue(httpError(500)) })
    await render(<RegisterForm deps={d} onLogin={() => {}} />)
    await step1()
    await step2()
    await press('Criar conta')
    await waitFor(() => expect(screen.getByRole('button', { name: 'Criar conta' })).toBeEnabled())
    expect(screen.getByLabelText('Mês do aniversário')).toBeOnTheScreen()
  })
})

describe('ForgotPasswordForm', () => {
  it('e-mail inválido: erro no campo', async () => {
    const d = deps()
    await render(<ForgotPasswordForm deps={d} onBack={() => {}} />)
    await type('E-mail', 'nao-e-email')
    await press('Mandar link')
    expect(screen.getByText('Informe um e-mail válido.')).toBeOnTheScreen()
    expect(d.forgotPassword).not.toHaveBeenCalled()
  })

  it('enviado: "Olha seu e-mail", reenviar travado e "usar outro e-mail"', async () => {
    const d = deps()
    await render(<ForgotPasswordForm deps={d} onBack={() => {}} />)
    await type('E-mail', 'a@b.co')
    await press('Mandar link')
    expect(await screen.findByText('Reenviar em 0:45')).toBeOnTheScreen()
    expect(screen.getByRole('button', { name: 'Reenviar em 0:45' })).toBeDisabled()
    expect(d.forgotPassword).toHaveBeenCalledWith('a@b.co')
    await press('Usar outro e-mail')
    expect(screen.getByLabelText('E-mail')).toBeOnTheScreen()
  })

  it('erro ao mandar: aviso na folha', async () => {
    const d = deps({ forgotPassword: jest.fn().mockRejectedValue(httpError(429)) })
    await render(<ForgotPasswordForm deps={d} onBack={() => {}} />)
    await type('E-mail', 'a@b.co')
    await press('Mandar link')
    expect(await screen.findByText('Muitas tentativas. Espere um pouco e tente de novo.')).toBeOnTheScreen()
  })
})
