import { describe, expect, it, vi } from 'vitest'
import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'

vi.stubGlobal('window', { innerWidth: 360, innerHeight: 640 })
vi.stubGlobal('document', { body: {}, activeElement: null })
vi.mock('react-dom', async (importOriginal) => ({
  ...(await importOriginal<typeof import('react-dom')>()),
  createPortal: (node: React.ReactNode) => node
}))

import { QUICK_EMOTES } from '../lib/emotes'
import { messageMenuGroups } from '../lib/messageMenu'
import { runMenuAction, runShiftAction } from '../lib/messageMenuRun'
import MessageActionsBar from './MessageActionsBar'
import ActionMenu from '../../../shared/ui/ActionMenu'

const noop = (): void => {}

describe('MessageActionsBar', () => {
  it('barra de ícones: 3 reações rápidas, adicionar reação, responder e Mais', () => {
    const html = renderToStaticMarkup(
      <MessageActionsBar canReact onReact={noop} onTogglePicker={noop} onToggleSuperPicker={noop} onReply={noop} />
    )
    for (const emoji of QUICK_EMOTES.slice(0, 3)) {
      expect(html).toContain(`aria-label="Reagir com ${emoji}"`)
    }
    expect(html).not.toContain(`Reagir com ${QUICK_EMOTES[3]}`)
    expect(html).toContain('role="separator"')
    expect(html).toContain('aria-label="Adicionar reação"')
    expect(html).toContain('aria-label="Adicionar super reação"')
    expect(html).toContain('aria-label="Responder"')
    expect(html).toContain('title="Responder"')
    expect(html).toContain('aria-label="Mais"')
    expect(html).toContain('aria-haspopup="menu"')
  })

  it('sem textos soltos de ação na barra (vão para o "Mais")', () => {
    const html = renderToStaticMarkup(
      <MessageActionsBar
        canReact
        onReact={noop}
        onTogglePicker={noop} onToggleSuperPicker={noop}
        onReply={noop}
        onCopy={noop}
        onEdit={noop}
        canPin
        onTogglePin={noop}
        onDelete={noop}
      />
    )
    expect(html).not.toContain('>Responder<')
    expect(html).not.toContain('>Fixar<')
    expect(html).not.toContain('>Excluir<')
  })

  it('sem permissão de reagir: só responder e Mais', () => {
    const html = renderToStaticMarkup(
      <MessageActionsBar canReact={false} onReact={noop} onTogglePicker={noop} onToggleSuperPicker={noop} onReply={noop} />
    )
    expect(html).not.toContain('Reagir com')
    expect(html).not.toContain('Adicionar reação')
    expect(html).not.toContain('Adicionar super reação')
    expect(html).toContain('aria-label="Responder"')
    expect(html).toContain('aria-label="Mais"')
  })

  it('sem super reação aqui (Melhorias): nem o botão nem o item do menu', () => {
    const html = renderToStaticMarkup(
      <MessageActionsBar canReact onReact={noop} onTogglePicker={noop} onReply={noop} />
    )
    expect(html).toContain('aria-label="Adicionar reação"')
    expect(html).not.toContain('super reação')
  })

  it('menu aberto marca o "…" como expandido', () => {
    const html = renderToStaticMarkup(
      <MessageActionsBar
        canReact
        onReact={noop}
        onTogglePicker={noop} onToggleSuperPicker={noop}
        onReply={noop}
        menuOpen
        onMenuOpenChange={noop}
      />
    )
    expect(html).toContain('aria-expanded="true"')
  })
})

describe('MessageActionsBar com o Shift apertado', () => {
  const full = {
    canReact: true,
    onReact: noop,
    onTogglePicker: noop,
    onReply: noop,
    onCopy: noop,
    onEdit: noop,
    onForward: noop,
    canPin: true,
    onTogglePin: noop,
    onToggleFavorite: noop,
    onDelete: noop
  }
  const labels = (html: string): string[] => [...html.matchAll(/aria-label="([^"]+)"/g)].map((m) => m[1])

  it('vira a versão completa, com um atalho por ação', () => {
    const html = renderToStaticMarkup(<MessageActionsBar {...full} expanded />)
    expect(labels(html)).toEqual([
      'Ações da mensagem',
      'Copiar texto',
      'Favoritar',
      'Fixar mensagem',
      'Responder',
      'Adicionar reação',
      'Editar mensagem',
      'Encaminhar',
      'Excluir mensagem'
    ])
    expect(html).toContain('text-danger!')
  })

  it('sem o Shift, a barra de sempre', () => {
    const html = renderToStaticMarkup(<MessageActionsBar {...full} />)
    expect(labels(html)).toContain('Mais')
    expect(labels(html)).not.toContain('Excluir mensagem')
  })

  it('só o que a pessoa pode: sem excluir, editar nem fixar', () => {
    const html = renderToStaticMarkup(
      <MessageActionsBar {...full} expanded onDelete={undefined} onEdit={undefined} canPin={false} canReact={false} />
    )
    expect(labels(html)).toEqual(['Ações da mensagem', 'Copiar texto', 'Favoritar', 'Responder', 'Encaminhar'])
  })
})

describe('runMenuAction', () => {
  it('excluir pelo menu pede confirmação; pelo atalho do Shift, exclui direto', () => {
    const onDelete = vi.fn()
    const onDeleteNow = vi.fn()
    const props = { canReact: true, onReact: noop, onTogglePicker: noop, onReply: noop, onDelete, onDeleteNow }
    runMenuAction('delete', props)
    expect(onDelete).toHaveBeenCalledOnce()
    expect(onDeleteNow).not.toHaveBeenCalled()
    runShiftAction('delete', props)
    expect(onDelete).toHaveBeenCalledOnce()
    expect(onDeleteNow).toHaveBeenCalledOnce()
  })

  it('nos outros atalhos do Shift, a mesma ação do menu', () => {
    const onReply = vi.fn()
    runShiftAction('reply', { canReact: true, onReact: noop, onTogglePicker: noop, onReply })
    expect(onReply).toHaveBeenCalledOnce()
  })
})

describe('ActionMenu', () => {
  const anchor = {
    getBoundingClientRect: () => ({ top: 100, bottom: 132, left: 300, right: 332 }),
    contains: () => false,
    focus: noop
  } as unknown as HTMLElement

  it('itens em grupos com divisória, excluir em vermelho', () => {
    const groups = messageMenuGroups({
      canReact: true,
      canEdit: true,
      canPin: true,
      isPinned: false,
      canCopy: true,
      canDelete: true,
      deleteLabel: 'Excluir mensagem'
    })
    const html = renderToStaticMarkup(
      <ActionMenu anchor={anchor} groups={groups} onAction={noop} onClose={noop} />
    )
    expect(html).toContain('role="menu"')
    expect(html.match(/role="menuitem"/g)).toHaveLength(6)
    expect(html.match(/role="separator"/g)).toHaveLength(2)
    for (const label of [
      'Adicionar reação',
      'Editar mensagem',
      'Responder',
      'Fixar mensagem',
      'Copiar texto'
    ]) {
      expect(html).toContain(`>${label}<`)
    }
    expect(html).toMatch(/text-danger[^>]*>Excluir mensagem</)
  })

  it('renderiza Denunciar mensagem em vermelho quando canReport está ativo', () => {
    const groups = messageMenuGroups({
      canReact: false,
      canEdit: false,
      canPin: false,
      isPinned: false,
      canCopy: true,
      canDelete: false,
      deleteLabel: 'Excluir mensagem',
      canReport: true
    })
    const html = renderToStaticMarkup(
      <ActionMenu anchor={anchor} groups={groups} onAction={noop} onClose={noop} />
    )
    expect(html).toMatch(/text-danger[^>]*>Denunciar mensagem</)
  })
})
