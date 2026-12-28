import { describe, expect, it } from 'vitest'
import { withPresence, type PresenceMaps } from './presenceMaps'

const maps: PresenceMaps = {
  presence: { ana: true, bia: false },
  statuses: { ana: 'online', bia: 'offline' }
}

describe('withPresence', () => {
  it('alguém entrou, alguém saiu', () => {
    const next = withPresence(maps, { ana: 'offline', caio: 'dnd' })
    expect(next.presence).toEqual({ ana: false, bia: false, caio: true })
    expect(next.statuses).toEqual({ ana: 'offline', bia: 'offline', caio: 'dnd' })
  })

  it('quem só ficou ausente não mexe em quem está online: a lista de membros não remonta', () => {
    const next = withPresence(maps, { ana: 'idle' })
    expect(next.presence).toBe(maps.presence)
    expect(next.statuses.ana).toBe('idle')
  })

  it('a mesma presença de novo (releitura depois de reconectar) não muda nada', () => {
    const next = withPresence(maps, { ana: 'online', bia: 'offline' })
    expect(next.presence).toBe(maps.presence)
    expect(next.statuses).toBe(maps.statuses)
  })

  it('invisível de outra pessoa chega como offline; o meu continua valendo como online', () => {
    expect(withPresence(maps, { eu: 'invisible' }).presence.eu).toBe(true)
  })
})
