import { beforeEach, describe, expect, it, vi } from 'vitest'
import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'

const h = vi.hoisted(() => ({
  target: null as unknown
}))

vi.stubGlobal('window', { innerWidth: 1024, innerHeight: 768 })
vi.stubGlobal('document', { body: {}, activeElement: null })
vi.mock('react-dom', async (orig) => ({
  ...(await orig<typeof import('react-dom')>()),
  createPortal: (node: React.ReactNode) => node
}))
vi.mock('../store/reportModalStore', () => ({
  useReportModalStore: (sel: (s: { target: unknown; close: () => void }) => unknown) =>
    sel({ target: h.target, close: () => {} })
}))

import ReportModal from './ReportModal'

describe('ReportModal', () => {
  beforeEach(() => {
    h.target = null
  })

  it('fechado não renderiza nada', () => {
    expect(renderToStaticMarkup(<ReportModal />)).toBe('')
  })

  it('mensagem em servidor mostra os dois destinos e categorias de mensagem', () => {
    h.target = {
      kind: 'message',
      messageId: 'm1',
      authorId: 'u1',
      authorName: 'Ana',
      preview: 'mensagem de teste',
      serverId: 's1'
    }
    const html = renderToStaticMarkup(<ReportModal />)
    expect(html).toContain('Denunciar mensagem')
    expect(html).toContain('Para quem enviar?')
    expect(html).toContain('Administradores do servidor')
    expect(html).toContain('Administração da Salinha')
    expect(html).toContain('Assédio ou ofensas')
    expect(html).toContain('Enviar denúncia')
  })

  it('mensagem em DM mostra aviso fixo da Salinha', () => {
    h.target = {
      kind: 'message',
      messageId: 'm2',
      authorId: 'u1',
      authorName: 'Ana'
    }
    const html = renderToStaticMarkup(<ReportModal />)
    expect(html).toContain('Esta denúncia será enviada para a administração da Salinha.')
    expect(html).not.toContain('Administradores do servidor')
  })

  it('servidor, conduta: nome e ícone do servidor, motivos de conduta e um destino só', () => {
    h.target = { kind: 'server', focus: 'conduct', serverId: 's1', name: 'Clube', iconUrl: '/api/profile-media/i1' }
    const html = renderToStaticMarkup(<ReportModal />)
    expect(html).toContain('Denunciar servidor')
    expect(html).toContain('Clube')
    expect(html).toContain('/api/profile-media/i1')
    expect(html).toContain('Assédio ou ofensas')
    expect(html).toContain('Quem administra o servidor não vê quem denunciou.')
    expect(html).not.toContain('Para quem enviar?')
  })

  it('servidor, aparência: só imagem, capa, nome e outro motivo', () => {
    h.target = { kind: 'server', focus: 'look', serverId: 's1', name: 'Clube' }
    const html = renderToStaticMarkup(<ReportModal />)
    for (const text of ['Denunciar imagem, capa ou nome', 'Imagem inapropriada', 'Capa inapropriada', 'Nome inapropriado', 'Outro motivo']) {
      expect(html).toContain(text)
    }
    expect(html).not.toContain('Assédio ou ofensas')
  })

  it('perfil mostra categorias de perfil', () => {
    h.target = {
      kind: 'profile',
      userId: 'u2',
      displayName: 'Bia',
      username: 'bia'
    }
    const html = renderToStaticMarkup(<ReportModal />)
    expect(html).toContain('Denunciar perfil')
    expect(html).toContain('Avatar ou banner explícito / gore')
    expect(html).toContain('Links suspeitos ou golpe')
  })
})
