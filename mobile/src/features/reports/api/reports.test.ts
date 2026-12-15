const mockRequest = jest.fn()

jest.mock('../../../shared/api/client', () => ({
  request: (...a: unknown[]) => mockRequest(...a)
}))

import {
  createReport,
  fetchServerReports,
  fetchServerReportsCount,
  filterQuery,
  resolveServerReport
} from './reports'

describe('reports API', () => {
  beforeEach(() => jest.clearAllMocks())

  it('monta query string apenas com filtros preenchidos', () => {
    expect(filterQuery()).toBe('')
    expect(filterQuery({})).toBe('')
    expect(filterQuery({ status: 'open', target_type: 'message', limit: 25 })).toBe(
      '?status=open&target_type=message&limit=25'
    )
  })

  it('chama os endpoints corretos de criação, fila, contagem e resolução', async () => {
    mockRequest.mockResolvedValue({})
    await createReport({ target_type: 'message', destination: 'server', category: 'harassment', details: 'x', message_id: 'm1' })
    expect(mockRequest).toHaveBeenLastCalledWith('/reports', expect.objectContaining({ method: 'POST' }))

    await fetchServerReports('s1', { status: 'open' })
    expect(mockRequest).toHaveBeenLastCalledWith('/servers/s1/reports?status=open')

    await fetchServerReportsCount('s1')
    expect(mockRequest).toHaveBeenLastCalledWith('/servers/s1/reports/count')

    await resolveServerReport('s1', 'r1', 'resolved', 'ok')
    expect(mockRequest).toHaveBeenLastCalledWith(
      '/servers/s1/reports/r1/resolve',
      expect.objectContaining({ method: 'POST' })
    )
  })
})
