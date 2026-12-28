import { describe, expect, it, vi } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import type { ReactElement } from 'react'
import { serverCleanOptions } from '../../lib/serverActions'
import { CleanServerBody } from './CleanServerModal'
import { DeleteServerBody } from './DeleteServerModal'
import { RenameServerBody } from './RenameServerModal'
import { RevokeInvitesBody } from './RevokeInvitesModal'
import { SuspendServerBody } from './SuspendServerModal'
import { TransferOwnerBody } from './TransferOwnerModal'

type FormProps = { onSubmit?: (e: { preventDefault: () => void }) => void }

describe('SuspendServerBody', () => {
  const base = {
    reason: '',
    error: null,
    pending: false,
    onReason: () => {},
    onSubmit: () => {},
    onCancel: () => {}
  }

  it('modo suspender pede motivo visível aos membros e botão danger', () => {
    const html = renderToStaticMarkup(<SuspendServerBody {...base} mode="suspender" />)
    expect(html).toContain(
      'Os membros deixam de acessar canais, chat e chamadas na hora, e veem o motivo abaixo ao abrir o servidor. Você pode reativar depois.'
    )
    expect(html).toContain('Motivo (visível para os membros)')
    expect(html).toContain('>Suspender servidor</button>')
    expect(html).toContain('>Cancelar</button>')
  })

  it('modo reativar oculta motivo e exibe texto de reativação', () => {
    const html = renderToStaticMarkup(<SuspendServerBody {...base} mode="reativar" />)
    expect(html).toContain(
      'Os membros voltam a acessar canais, mensagens e chamadas normalmente.'
    )
    expect(html).not.toContain('Motivo')
    expect(html).toContain('>Reativar servidor</button>')
  })

  it('exibe erro inline e chama onSubmit no envio', () => {
    const onSubmit = vi.fn()
    const html = renderToStaticMarkup(
      <SuspendServerBody {...base} mode="suspender" error="Informe o motivo." />
    )
    expect(html).toContain('role="alert"')
    expect(html).toContain('Informe o motivo.')
    const form = SuspendServerBody({
      ...base,
      mode: 'suspender',
      onSubmit
    }) as ReactElement<FormProps>
    const preventDefault = vi.fn()
    form.props.onSubmit?.({ preventDefault })
    expect(preventDefault).toHaveBeenCalled()
    expect(onSubmit).toHaveBeenCalledTimes(1)
  })
})

describe('DeleteServerBody', () => {
  const base = {
    serverName: 'Clube',
    confirmation: '',
    reason: '',
    error: null,
    pending: false,
    onConfirmation: () => {},
    onReason: () => {},
    onSubmit: () => {},
    onCancel: () => {}
  }

  it('exige confirmação exata do nome e mantém botão desabilitado até bater', () => {
    const locked = renderToStaticMarkup(<DeleteServerBody {...base} confirmation="clube" />)
    expect(locked).toContain('Esta ação não tem volta.')
    expect(locked).toContain('Digite o nome do servidor para confirmar')
    expect(locked).toContain('Motivo (opcional)')
    expect(locked).toMatch(/disabled=""[^>]*>Apagar de vez/)

    const ready = renderToStaticMarkup(<DeleteServerBody {...base} confirmation=" Clube " />)
    expect(ready).not.toMatch(/disabled=""[^>]*>Apagar de vez/)
  })

  it('submeter o formulário chama onSubmit', () => {
    const onSubmit = vi.fn()
    const form = DeleteServerBody({
      ...base,
      confirmation: 'Clube',
      onSubmit
    }) as ReactElement<FormProps>
    const preventDefault = vi.fn()
    form.props.onSubmit?.({ preventDefault })
    expect(preventDefault).toHaveBeenCalled()
    expect(onSubmit).toHaveBeenCalledTimes(1)
  })
})

describe('RenameServerBody', () => {
  const base = {
    name: 'Clube',
    reason: '',
    error: null,
    pending: false,
    onName: () => {},
    onReason: () => {},
    onSubmit: () => {},
    onCancel: () => {}
  }

  it('exibe campos de nome e motivo opcional com botão Salvar nome', () => {
    const html = renderToStaticMarkup(<RenameServerBody {...base} error="Nome inválido." />)
    expect(html).toContain('Novo nome do servidor')
    expect(html).toContain('value="Clube"')
    expect(html).toContain('Motivo (opcional)')
    expect(html).toContain('>Salvar nome</button>')
    expect(html).toContain('Nome inválido.')
  })

  it('submeter o formulário chama onSubmit', () => {
    const onSubmit = vi.fn()
    const form = RenameServerBody({ ...base, onSubmit }) as ReactElement<FormProps>
    const preventDefault = vi.fn()
    form.props.onSubmit?.({ preventDefault })
    expect(preventDefault).toHaveBeenCalled()
    expect(onSubmit).toHaveBeenCalledTimes(1)
  })
})

describe('CleanServerBody', () => {
  const base = {
    options: serverCleanOptions({
      has_icon: true,
      description: 'Sala de jogos',
      has_banner: false,
      has_strip: false,
      tag_name: 'JOGO'
    }),
    allEmpty: false,
    selected: ['icone' as const],
    reason: '',
    error: null,
    pending: false,
    onToggle: () => {},
    onReason: () => {},
    onSubmit: () => {},
    onCancel: () => {}
  }

  it('lista os 5 itens com prévia e marca os vazios como desabilitados', () => {
    const html = renderToStaticMarkup(<CleanServerBody {...base} />)
    expect(html).toContain('Escolha o que remover do visual e do cartão deste servidor.')
    expect(html).toContain('Ícone')
    expect(html).toContain('Descrição')
    expect(html).toContain('Sala de jogos')
    expect(html).toContain('Banner')
    expect(html).toContain('Faixa')
    expect(html).toContain('Tag')
    expect(html).toContain('JOGO')
    expect(html.match(/Já está vazio/g)).toHaveLength(2)
    expect(html.match(/type="checkbox"[^>]*disabled=""/g)).toHaveLength(2)
    expect(html).toContain('>Limpar selecionados</button>')
  })

  it('quando tudo vazio mostra aviso e desabilita envio', () => {
    const html = renderToStaticMarkup(
      <CleanServerBody
        {...base}
        options={serverCleanOptions({
          has_icon: false,
          description: '',
          has_banner: false,
          has_strip: false,
          tag_name: ''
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
    const form = CleanServerBody({ ...base, onSubmit }) as ReactElement<FormProps>
    const preventDefault = vi.fn()
    form.props.onSubmit?.({ preventDefault })
    expect(preventDefault).toHaveBeenCalled()
    expect(onSubmit).toHaveBeenCalledTimes(1)
  })
})

describe('TransferOwnerBody', () => {
  const base = {
    candidates: [
      {
        id: 'u2',
        username: 'bia',
        display_name: 'Bia',
        avatar_url: '',
        joined_at: '2026-02-01'
      }
    ],
    selectedId: 'u2',
    reason: '',
    error: null,
    pending: false,
    onSelect: () => {},
    onReason: () => {},
    onSubmit: () => {},
    onCancel: () => {}
  }

  it('lista candidatos humanos com rádio e botão Transferir posse', () => {
    const html = renderToStaticMarkup(<TransferOwnerBody {...base} />)
    expect(html).toContain('O membro escolhido passa a ser o dono do servidor na hora.')
    expect(html).toContain('Novo dono')
    expect(html).toContain('Bia')
    expect(html).toContain('@bia')
    expect(html).toContain('type="radio"')
    expect(html).toContain('>Transferir posse</button>')
  })

  it('sem candidatos humanos mostra aviso e desabilita envio', () => {
    const html = renderToStaticMarkup(
      <TransferOwnerBody {...base} candidates={[]} selectedId="" />
    )
    expect(html).toContain('Não há outro membro humano disponível para receber a posse.')
    expect(html).toMatch(/disabled=""[^>]*>Transferir posse/)
  })

  it('submeter o formulário chama onSubmit', () => {
    const onSubmit = vi.fn()
    const form = TransferOwnerBody({ ...base, onSubmit }) as ReactElement<FormProps>
    const preventDefault = vi.fn()
    form.props.onSubmit?.({ preventDefault })
    expect(preventDefault).toHaveBeenCalled()
    expect(onSubmit).toHaveBeenCalledTimes(1)
  })
})

describe('RevokeInvitesBody', () => {
  const base = {
    reason: '',
    error: null,
    pending: false,
    onReason: () => {},
    onSubmit: () => {},
    onCancel: () => {}
  }

  it('exibe descrição, motivo opcional e botão Revogar convites', () => {
    const html = renderToStaticMarkup(<RevokeInvitesBody {...base} error="Erro." />)
    expect(html).toContain(
      'O link atual, os links com validade, o link próprio e os convites pendentes deixam de valer na hora.'
    )
    expect(html).toContain('Motivo (opcional)')
    expect(html).toContain('>Revogar convites</button>')
    expect(html).toContain('Erro.')
  })

  it('submeter o formulário chama onSubmit', () => {
    const onSubmit = vi.fn()
    const form = RevokeInvitesBody({ ...base, onSubmit }) as ReactElement<FormProps>
    const preventDefault = vi.fn()
    form.props.onSubmit?.({ preventDefault })
    expect(preventDefault).toHaveBeenCalled()
    expect(onSubmit).toHaveBeenCalledTimes(1)
  })
})
