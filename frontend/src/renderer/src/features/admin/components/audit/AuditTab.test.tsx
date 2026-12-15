import { describe, expect, it, vi } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router-dom'
import type { AuditEntry } from '../../api/admin'
import type { LoadState } from '../../hooks/useLoad'
import { pageLoaded, startSearch } from '../../lib/paging'

let filters: LoadState<unknown> = { status: 'loading' }
vi.mock('../../hooks/useAudit', () => ({
  useAuditFilters: () => ({ state: filters, reload: () => {} }),
  useAuditList: () => ({
    list: pageLoaded(startSearch<AuditEntry>(''), '', 1, [], false),
    loadMore: () => {},
    reload: () => {},
    patch: () => {}
  })
}))

import AuditTab from './AuditTab'

const render = (state: LoadState<unknown>): string => {
  filters = state
  return renderToStaticMarkup(
    <MemoryRouter>
      <AuditTab />
    </MemoryRouter>
  )
}

describe('AuditTab', () => {
  it('filtros que não carregaram avisam e deixam tentar de novo', () => {
    const html = render({ status: 'error', error: new Error('rede') })
    expect(html).toContain('Não foi possível carregar os filtros.')
    expect(html).toContain('Tentar de novo')
  })
  it('carregando ou prontos, sem aviso', () => {
    expect(render({ status: 'loading' })).not.toContain('Não foi possível carregar os filtros.')
    expect(render({ status: 'ready', data: { actors: [], actions: [] } })).not.toContain(
      'Tentar de novo'
    )
  })
})
