import { describe, expect, it, vi } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import type { ReactElement, ReactNode } from 'react'
import type { UserDetail } from '../../api/admin'
import { ConfirmActionBody } from './ConfirmAction'
import { UserActions } from './UserActions'

const user = (over: Partial<UserDetail> = {}): UserDetail => ({
  id: 'u1',
  username: 'bruno',
  display_name: 'Bruno',
  avatar_url: '',
  email: 'b@x.com',
  email_verified_at: '2026-01-01T00:00:00Z',
  created_at: '2026-01-01T00:00:00Z',
  suspended_at: null,
  removed: false,
  is_bot: false,
  team: false,
  founder: true,
  online: false,
  servers: [],
  servers_total: 0,
  badges: [],
  last_device: null,
  ...over
})

const actions = (u: UserDetail, myId = 'eu', busy = false): string =>
  renderToStaticMarkup(<UserActions user={u} myId={myId} busy={busy} onDone={() => {}} />)

describe('UserActions', () => {
  it('com o detalhe recarregando, os botões esperam', () => {
    expect(actions(user())).not.toContain('disabled=""')
    const html = actions(user(), 'eu', true)
    expect(html.match(/<button[^>]*disabled=""/g)).toHaveLength(10)
  })
  it('conta comum: os botões das ações e edições', () => {
    const html = actions(user())
    expect(html).toContain('>Alterar @</button>')
    expect(html).toContain('>Alterar nome</button>')
    expect(html).toContain('>Alterar e-mail</button>')
    expect(html).toContain('>Limpar perfil</button>')
    expect(html).toContain('>Encerrar sessões</button>')
    expect(html).toContain('>Resetar senha</button>')
    expect(html).toContain('>Suspender</button>')
    expect(html).toContain('>Tirar Fundador</button>')
  })
  it('conta do time não tem resetar senha nem alterar e-mail', () => {
    const html = actions(user({ team: true }))
    expect(html).not.toContain('Resetar senha')
    expect(html).not.toContain('Alterar e-mail')
    expect(html).toContain('>Alterar @</button>')
    expect(html).toContain('>Alterar nome</button>')
    expect(html).toContain('>Limpar perfil</button>')
    expect(html).toContain('>Encerrar sessões</button>')
  })
  it('o aviso antes de resetar diz qual senha a conta vai ter', () => {
    const html = renderToStaticMarkup(<ConfirmActionBody {...base} kind="resetar-senha" />)
    expect(html).toContain('salinha@2026')
    expect(html).toContain('sai de todos os aparelhos')
  })
  it('conta de bot não tem botão de ação', () => {
    const html = actions(user({ is_bot: true }))
    expect(html).not.toContain('</button>')
    expect(html).toContain('Conta de bot: o painel não age sobre ela.')
  })
  it('na sua própria conta, permite alterar @ e nome mas bloqueia ações destrutivas e e-mail/limpar', () => {
    const html = actions(user({ id: 'eu' }), 'eu')
    expect(html).toContain('>Alterar @</button>')
    expect(html).toContain('>Alterar nome</button>')
    expect(html).not.toContain('Alterar e-mail')
    expect(html).not.toContain('Limpar perfil')
    expect(html).not.toContain('Encerrar sessões')
    expect(html).not.toContain('Suspender')
    expect(html).not.toContain('Tirar Fundador')
    expect(html).not.toContain('Nada a fazer')
  })
})

type Props = { children?: ReactNode; onSubmit?: (e: { preventDefault: () => void }) => void }

const base = {
  teamTarget: false,
  reason: '',
  onReason: () => {},
  pending: false,
  onConfirm: () => {},
  onCancel: () => {}
}

describe('ConfirmActionBody', () => {
  it('confirmar o formulário chama a ação', () => {
    const onConfirm = vi.fn()
    const form = ConfirmActionBody({ ...base, kind: 'suspender', onConfirm }) as ReactElement<Props>
    const preventDefault = vi.fn()
    form.props.onSubmit?.({ preventDefault })
    expect(preventDefault).toHaveBeenCalled()
    expect(onConfirm).toHaveBeenCalledTimes(1)
  })
  it('diz o efeito; suspender pede o motivo; outra ação não', () => {
    const suspend = renderToStaticMarkup(<ConfirmActionBody {...base} kind="suspender" />)
    expect(suspend).toContain('não consegue entrar até alguém do time reativar a conta')
    expect(suspend).toContain('Motivo (fica só na auditoria)')
    expect(suspend).toContain('maxLength="200"')
    expect(renderToStaticMarkup(<ConfirmActionBody {...base} kind="reativar" />)).not.toContain(
      'Motivo'
    )
  })
  it('conta do time ganha o aviso', () => {
    expect(
      renderToStaticMarkup(<ConfirmActionBody {...base} kind="encerrar-sessoes" teamTarget />)
    ).toContain('Esta conta é do time.')
    expect(
      renderToStaticMarkup(<ConfirmActionBody {...base} kind="encerrar-sessoes" />)
    ).not.toContain('do time')
  })
  it('enviando, "Cancelar" não fecha', () => {
    expect(renderToStaticMarkup(<ConfirmActionBody {...base} kind="reativar" />)).not.toMatch(
      /disabled=""[^>]*>Cancelar/
    )
    expect(renderToStaticMarkup(<ConfirmActionBody {...base} kind="reativar" pending />)).toMatch(
      /disabled=""[^>]*>Cancelar/
    )
  })
})
