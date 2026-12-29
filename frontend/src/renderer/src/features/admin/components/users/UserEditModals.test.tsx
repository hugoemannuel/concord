import { describe, expect, it, vi } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import type { ReactElement } from 'react'
import { profileCleanOptions } from '../../lib/userModeration'
import { CleanProfileBody } from './CleanProfileModal'
import { EditEmailBody } from './EditEmailModal'
import { EditIdentityBody } from './EditIdentityModal'

type FormProps = { onSubmit?: (e: { preventDefault: () => void }) => void }

describe('EditIdentityBody', () => {
  const base = {
    value: 'bruno',
    reason: '',
    error: null,
    teamTarget: false,
    pending: false,
    onValue: () => {},
    onReason: () => {},
    onSubmit: () => {},
    onCancel: () => {}
  }

  it('textos e campos para alterar @', () => {
    const html = renderToStaticMarkup(<EditIdentityBody {...base} kind="alterar-username" />)
    expect(html).toContain('A troca vale na hora e não conta no prazo de 7 dias da conta.')
    expect(html).toContain('Novo nome de usuário')
    expect(html).toContain('value="bruno"')
    expect(html).toContain('Motivo (opcional)')
    expect(html).toContain('>Salvar @</button>')
    expect(html).toContain('>Cancelar</button>')
  })

  it('textos para alterar nome, aviso de time e erro inline', () => {
    const html = renderToStaticMarkup(
      <EditIdentityBody
        {...base}
        kind="alterar-nome"
        value="Bruno"
        teamTarget
        error="Nome inválido."
      />
    )
    expect(html).toContain(
      'O novo nome aparece na hora no chat, nos servidores e no cartão de perfil.'
    )
    expect(html).toContain('Novo nome de exibição')
    expect(html).toContain('>Salvar nome</button>')
    expect(html).toContain('Esta conta é do time.')
    expect(html).toContain('role="alert"')
    expect(html).toContain('Nome inválido.')
  })

  it('submeter o formulário chama onSubmit', () => {
    const onSubmit = vi.fn()
    const form = EditIdentityBody({
      ...base,
      kind: 'alterar-username',
      onSubmit
    }) as ReactElement<FormProps>
    const preventDefault = vi.fn()
    form.props.onSubmit?.({ preventDefault })
    expect(preventDefault).toHaveBeenCalled()
    expect(onSubmit).toHaveBeenCalledTimes(1)
  })
})

describe('EditEmailBody', () => {
  const base = {
    email: '',
    placeholder: 'atual@x.com',
    verified: true,
    revokeSessions: false,
    reason: '',
    error: null,
    pending: false,
    onEmail: () => {},
    onVerified: () => {},
    onRevokeSessions: () => {},
    onReason: () => {},
    onSubmit: () => {},
    onCancel: () => {}
  }

  it('textos, checkboxes (verificado marcado e sessões desmarcado) e botão salvar', () => {
    const html = renderToStaticMarkup(<EditEmailBody {...base} />)
    expect(html).toContain(
      'Se não marcar como verificado, a conta recebe um link de confirmação no novo endereço.'
    )
    expect(html).toContain('Novo e-mail')
    expect(html).toContain('Marcar e-mail como verificado')
    expect(html).toContain('Encerrar todas as sessões da conta')
    expect(html).toContain('Motivo (opcional)')
    expect(html).toContain('>Salvar e-mail</button>')
    expect(html.match(/type="checkbox"[^>]*checked=""/g)).toHaveLength(1)
  })

  it('exibe erro inline e trava cancelar enquanto envia', () => {
    const html = renderToStaticMarkup(<EditEmailBody {...base} error="E-mail já em uso." pending />)
    expect(html).toContain('E-mail já em uso.')
    expect(html).toMatch(/disabled=""[^>]*>Cancelar/)
  })

  it('submeter o formulário chama onSubmit', () => {
    const onSubmit = vi.fn()
    const form = EditEmailBody({ ...base, onSubmit }) as ReactElement<FormProps>
    const preventDefault = vi.fn()
    form.props.onSubmit?.({ preventDefault })
    expect(preventDefault).toHaveBeenCalled()
    expect(onSubmit).toHaveBeenCalledTimes(1)
  })
})

describe('CleanProfileBody', () => {
  const base = {
    options: profileCleanOptions({
      has_avatar: true,
      has_banner: false,
      bio: 'Minha bio longa',
      status_text: '',
      typing_phrase: 'escrevendo'
    }),
    allEmpty: false,
    selected: ['avatar' as const],
    reason: '',
    error: null,
    teamTarget: false,
    pending: false,
    onToggle: () => {},
    onReason: () => {},
    onSubmit: () => {},
    onCancel: () => {}
  }

  it('lista os 5 itens com prévia nos preenchidos e "Já está vazio" desabilitado nos vazios', () => {
    const html = renderToStaticMarkup(<CleanProfileBody {...base} />)
    expect(html).toContain('Escolha o que remover do perfil global desta conta.')
    expect(html).toContain('Avatar')
    expect(html).toContain('Banner')
    expect(html).toContain('Bio')
    expect(html).toContain('Minha bio longa')
    expect(html).toContain('Nota')
    expect(html).toContain('Frase do &quot;digitando&quot;')
    expect(html).toContain('escrevendo')
    expect(html.match(/Já está vazio/g)).toHaveLength(2)
    expect(html.match(/type="checkbox"[^>]*disabled=""/g)).toHaveLength(2)
    expect(html).toContain('break-words')
    expect(html).toContain('>Limpar selecionados</button>')
  })

  it('quando tudo já está vazio, mostra aviso e desabilita o botão', () => {
    const html = renderToStaticMarkup(
      <CleanProfileBody
        {...base}
        options={profileCleanOptions({
          has_avatar: false,
          has_banner: false,
          bio: '',
          status_text: '',
          typing_phrase: ''
        })}
        allEmpty
        selected={[]}
      />
    )
    expect(html).toContain('Nenhum item preenchido para limpar.')
    expect(html).toMatch(/disabled=""[^>]*>Limpar selecionados/)
  })

  it('submeter o formulário chama onSubmit', () => {
    const onSubmit = vi.fn()
    const form = CleanProfileBody({ ...base, onSubmit }) as ReactElement<FormProps>
    const preventDefault = vi.fn()
    form.props.onSubmit?.({ preventDefault })
    expect(preventDefault).toHaveBeenCalled()
    expect(onSubmit).toHaveBeenCalledTimes(1)
  })
})
