import { describe, expect, it } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router-dom'
import Register from './Register'
import { RegisterDone, StepBirthday } from '../components/RegisterSteps'

const render = (path = '/register'): string =>
  renderToStaticMarkup(
    <MemoryRouter initialEntries={[path]}>
      <Register />
    </MemoryRouter>
  )

const values = {
  username: 'nico',
  displayName: 'Nico',
  email: 'nico@email.com',
  password: 'Salinha#2026',
  birthday: { day: null, month: null, year: null }
}

describe('Register', () => {
  it('começa no passo 1: nome, usuário e a prévia no chat, sem pedir senha', () => {
    const html = render()
    expect(html).toContain('Passo 1 de 3')
    expect(html).toContain('Nome de exibição')
    expect(html).toContain('Assim você aparece no chat')
    expect(html).not.toContain('Senha')
    expect(html).not.toContain('Confirmar senha')
  })

  it('o passo 3 mostra o aceite dos Termos e da Política, com os links', () => {
    const html = renderToStaticMarkup(<StepBirthday values={values} errors={{}} set={() => {}} />)
    expect(html).toContain('Ao criar a conta você concorda com os')
    expect(html).toContain('href="https://salinha.bhrx.com.br/termos.html"')
    expect(html).toContain('href="https://salinha.bhrx.com.br/privacidade.html"')
  })

  it('conta pronta: avisa do e-mail e, vindo de convite, do servidor que espera', () => {
    const plain = renderToStaticMarkup(
      <RegisterDone
        name="Nico"
        email="nico@email.com"
        inviteName={null}
        entering={false}
        onEnter={() => {}}
      />
    )
    expect(plain).toContain('Luz acesa, ')
    expect(plain).toContain('nico@email.com')
    expect(plain).toContain('Confirme pra entrar em servidores e mandar convites.')
    const invited = renderToStaticMarkup(
      <RegisterDone
        name="Nico"
        email="nico@email.com"
        inviteName="Resenha"
        entering={false}
        onEnter={() => {}}
      />
    )
    expect(invited).toContain('Confirme pra entrar em Resenha.')
  })
})
