import { describe, expect, it } from 'vitest'
import { ADMIN_TABS } from './adminTabs'

describe('ADMIN_TABS', () => {
  // Sem travar a lista: aba nova é uma entrada no registro, sem mexer neste teste.
  it('ids únicos e que cabem na URL; Visão geral é a primeira', () => {
    const ids = ADMIN_TABS.map((t) => t.id)
    expect(new Set(ids).size).toBe(ids.length)
    for (const id of ids) expect(id).toMatch(/^[a-z0-9-]+$/)
    expect(ids[0]).toBe('visao-geral')
  })
})
