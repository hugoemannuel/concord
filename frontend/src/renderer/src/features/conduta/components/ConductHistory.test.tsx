import { describe, expect, it, vi } from 'vitest'

vi.mock('../hooks/useProofUrl', () => ({ useProofUrl: () => ({ status: 'ready', url: 'blob:x' }) }))

import { renderToStaticMarkup } from 'react-dom/server'
import ConductHistory, { HistoryBody } from './ConductHistory'

const entry = {
  id: 'r1',
  action: 'ban' as const,
  reason: 'Mandou spam\nem todo canal',
  created_at: '2026-12-14T15:00:00Z',
  server_id: 's9',
  server_name: 'Turma do Fundão',
  proof_ids: ['p1', 'p2']
}

describe('ConductHistory', () => {
  it('o aviso aparece com a contagem, sem clicar em nada', () => {
    const html = renderToStaticMarkup(<ConductHistory serverId="s1" requestId="q1" count={1} />)
    expect(html).toContain('Tem 1 registro de má conduta.')
    expect(html).toContain('Veja quem registrou e quando')
  })
  it('cada registro: tipo, servidor, data, motivo e as provas', () => {
    const html = renderToStaticMarkup(<HistoryBody serverId="s1" state={{ status: 'ready', entries: [entry] }} count={1} />)
    expect(html).toContain('Banimento')
    expect(html).toContain('Turma do Fundão')
    expect(html).toContain('14/12/2026')
    expect(html).toContain('Mandou spam')
    expect(html).toContain('Ampliar prova 1')
    expect(html).toContain('Ampliar prova 2')
  })
  it('mais registros que a lista: avisa o corte', () => {
    expect(
      renderToStaticMarkup(<HistoryBody serverId="s1" state={{ status: 'ready', entries: [entry] }} count={25} />)
    ).toContain('Mostrando os 1 mais recentes.')
  })
  it('falha e vazio', () => {
    expect(renderToStaticMarkup(<HistoryBody serverId="s1" state={{ status: 'failed' }} count={1} />)).toContain(
      'Não foi possível carregar o histórico.'
    )
    expect(renderToStaticMarkup(<HistoryBody serverId="s1" state={{ status: 'ready', entries: [] }} count={1} />)).toContain(
      'Nenhum registro visível agora.'
    )
  })
})
