import { describe, expect, it } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import type { PersonalToken } from '../api/tokens'
import CreateToken, { CreateTokenButton, TokenDialogBody } from './CreateToken'
import NewToken from './NewToken'
import TokenForm from './TokenForm'
import TokenList from './TokenList'

const NOW = Date.parse('2026-12-23T13:00:00Z')
const token: PersonalToken = {
  id: 't1',
  name: 'Backup',
  scopes: ['perfil.ler', 'mensagens.ler'],
  created_at: '2026-12-20T15:00:00Z',
  last_used_at: '2026-12-23T10:00:00Z',
  expires_at: '2027-01-22T13:00:00Z'
}
const list = (tokens: PersonalToken[]): string =>
  renderToStaticMarkup(<TokenList tokens={tokens} now={NOW} onRemove={async () => {}} />)

describe('TokenList', () => {
  it('nome, o que pode fazer, criado, último uso, validade e apagar', () => {
    const html = list([token])
    expect(html).toContain('Backup')
    expect(html).toContain('Ver perfil, ler mensagens')
    expect(html).toContain('Criado em 20/12/2026')
    expect(html).toContain('Usado há 3 h')
    expect(html).toContain('Vence em 30 dias')
    expect(html).toContain('aria-label="Apagar Backup"')
  })

  it('sem validade e nunca usado; vencido em destaque', () => {
    const html = list([{ ...token, last_used_at: undefined, expires_at: undefined }])
    expect(html).toContain('Nunca usado')
    expect(html).toContain('Não vence')
    expect(list([{ ...token, expires_at: '2026-12-01T00:00:00Z' }])).toMatch(
      /text-danger[^>]*>Venceu/
    )
  })

  it('vazio', () => {
    expect(list([])).toContain('Nenhum token ainda.')
  })
})

describe('TokenForm', () => {
  it('nome, permissões desmarcadas e validade em 90 dias', () => {
    const html = renderToStaticMarkup(
      <TokenForm
        permissions={[{ id: 'perfil.ler', summary: 'Ver o seu perfil' }]}
        onCreate={async () => null}
        onCancel={() => {}}
      />
    )
    expect(html).toContain('Ver o seu perfil')
    expect(html).not.toMatch(/type="checkbox"[^>]*checked/)
    expect(html).toMatch(/<option[^>]*value="90"[^>]*selected=""/)
    expect(html).toContain('Não vence')
  })
})

describe('NewToken', () => {
  it('mostra o token uma vez, com copiar e os avisos', () => {
    const html = renderToStaticMarkup(<NewToken token="sp_segredo" onDone={() => {}} />)
    expect(html).toContain('sp_segredo')
    expect(html).toContain('Copiar')
    expect(html).toContain('Ele não aparece de novo.')
    expect(html).toContain('Quem tiver este token age pela sua conta')
  })
})

describe('CreateToken', () => {
  const button = (count: number): string =>
    renderToStaticMarkup(<CreateTokenButton count={count} max={25} onClick={() => {}} />)
  const body = (token: string | null): string =>
    renderToStaticMarkup(
      <TokenDialogBody
        token={token}
        permissions={[]}
        onCreate={async () => null}
        onClose={() => {}}
      />
    )

  it('no limite, trava o botão e diz o que fazer', () => {
    expect(button(24)).not.toContain('disabled=""')
    expect(button(25)).toContain('disabled=""')
    expect(button(25)).toContain('Você já tem 25 tokens, o máximo.')
  })

  it('primeiro o formulário, depois o token', () => {
    expect(body(null)).toContain('Validade')
    expect(body('sp_segredo')).toContain('sp_segredo')
    expect(body('sp_segredo')).not.toContain('Validade')
  })

  it('começa fechado', () => {
    const html = renderToStaticMarkup(<CreateToken />)
    expect(html).toContain('Criar token')
    expect(html).not.toContain('Validade')
  })
})
