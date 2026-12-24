import { describe, expect, it, vi } from 'vitest'

vi.mock('../../../shared/ui/Avatar', () => ({ default: () => null }))

import { renderToStaticMarkup } from 'react-dom/server'
import JoinRequestList from './JoinRequestList'

const bia = { id: 'r1', user_id: 'u1', username: 'bia', display_name: 'Bia', avatar_url: null, created_at: '2026-12-13T11:55:00Z' }
const now = new Date('2026-12-13T12:00:00Z')
const noop = (): void => {}

describe('JoinRequestList', () => {
  it('cada pedido com nome, @, quando pediu e os dois botões', () => {
    const html = renderToStaticMarkup(
      <JoinRequestList serverId="s1" requests={[bia]} busyId={null} now={now} onAccept={noop} onRefuse={noop} />
    )
    expect(html).toContain('Bia')
    expect(html).toContain('@bia')
    expect(html).toContain('pediu há 5 min')
    expect(html).toContain('Aceitar')
    expect(html).toContain('Recusar')
    expect(html).not.toContain('bg-brand')
    expect(html).toContain('aria-label="Ver perfil de Bia"')
  })

  it('quem tem registro de má conduta mostra o histórico sozinho', () => {
    const html = renderToStaticMarkup(
      <JoinRequestList serverId="s1" requests={[{ ...bia, conduct_records: 2 }]} busyId={null} now={now} onAccept={noop} onRefuse={noop} />
    )
    expect(html).toContain('Tem 2 registros de má conduta.')
    expect(html).toContain('Carregando o histórico')
  })

  it('sem registro, sem aviso (e servidor antigo sem o campo também)', () => {
    const html = renderToStaticMarkup(
      <JoinRequestList serverId="s1" requests={[{ ...bia, conduct_records: 0 }, { ...bia, id: 'r2' }]} busyId={null} now={now} onAccept={noop} onRefuse={noop} />
    )
    expect(html).not.toContain('má conduta')
  })

  it('vazio: o aviso', () => {
    const html = renderToStaticMarkup(
      <JoinRequestList serverId="s1" requests={[]} busyId={null} now={now} onAccept={noop} onRefuse={noop} />
    )
    expect(html).toContain('Nenhum pedido de entrada no momento.')
  })
})
