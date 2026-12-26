import { beforeEach, describe, expect, it, vi } from 'vitest'

const request = vi.hoisted(() => vi.fn())
vi.mock('../../../../shared/api/client', () => ({ request }))

import { fetchEngineReport } from './engineReport'

describe('fetchEngineReport', () => {
  beforeEach(() => {
    request.mockReset()
    request.mockResolvedValue({ engines: [] })
  })

  it('pede a comparação dos motores nos últimos N dias', async () => {
    await expect(fetchEngineReport(3)).resolves.toEqual({ engines: [] })
    expect(request).toHaveBeenCalledWith('/obs/engine?days=3')
  })
})
