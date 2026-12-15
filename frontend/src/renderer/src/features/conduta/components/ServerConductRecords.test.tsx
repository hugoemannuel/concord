import { describe, expect, it, vi } from 'vitest'

vi.mock('../hooks/useProofUrl', () => ({ useProofUrl: () => ({ status: 'loading' }) }))
vi.mock('../../../shared/ui/Avatar', () => ({ default: () => null }))
vi.mock('../../../shared/ui/Modal', () => ({ default: () => null }))
const h = vi.hoisted(() => ({ records: undefined as unknown }))
vi.mock('../store/conductRecordsStore', () => ({
  useConductRecordsStore: Object.assign((select: (s: unknown) => unknown) => select({ byServer: { s1: h.records } }), {
    getState: () => ({ load: () => Promise.resolve() })
  })
}))

import { renderToStaticMarkup } from 'react-dom/server'
import ServerConductRecords, { RecordsBody } from './ServerConductRecords'

const rec = {
  id: 'r1',
  user_id: 'u1',
  username: 'bia',
  display_name: 'Bia',
  action: 'kick' as const,
  reason: 'Ofendeu geral',
  created_at: '2026-12-14T15:00:00Z',
  hidden: true,
  proof_ids: ['p1']
}
const noop = (): void => {}

describe('ServerConductRecords', () => {
  it('título, explicação e a lista com Retirar', () => {
    h.records = [rec]
    const html = renderToStaticMarkup(<ServerConductRecords serverId="s1" />)
    expect(html).toContain('Registros de má conduta')
    expect(html).toContain('Retire se foi engano')
    expect(html).toContain('Bia')
    expect(html).toContain('Expulsão · 14/12/2026')
    expect(html).toContain('ocultado pelo time da Salinha')
    expect(html).toContain('Ofendeu geral')
    expect(html).toContain('Retirar')
    expect(html).toContain('Prova 1: carregando')
  })
  it('carregando, falha e vazio', () => {
    expect(renderToStaticMarkup(<RecordsBody serverId="s1" records={undefined} failed={false} onWithdraw={noop} />)).toContain(
      'Carregando'
    )
    expect(renderToStaticMarkup(<RecordsBody serverId="s1" records={[]} failed={true} onWithdraw={noop} />)).toContain(
      'Não foi possível carregar os registros.'
    )
    expect(renderToStaticMarkup(<RecordsBody serverId="s1" records={[]} failed={false} onWithdraw={noop} />)).toContain(
      'Nenhum registro de má conduta feito por este servidor.'
    )
  })
})
