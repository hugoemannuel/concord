import { describe, expect, it } from 'vitest'
import { duelo, seat, vagas } from './fixtures.test-utils'
import { homeMatches } from './homeMatches'

const NOW = new Date('2026-12-18T15:00:00')

describe('homeMatches', () => {
  it('separa as minhas das que posso pegar ou aceitar agora', () => {
    const minha = vagas({ id: 'a' })
    const pegavel = vagas({ id: 'b', created_by: 'zeca', seats: [seat('a', 0, 'zeca'), seat('a', 1)] })
    const cheia = vagas({ id: 'c', seats: [seat('a', 0, 'zeca'), seat('a', 1, 'leo')] })
    const desafio = duelo(false, { id: 'd', server: { id: 'toca', name: 'Toca', icon_url: null }, seats: [seat('a', 0, 'zeca'), seat('b', 0)] })
    const { mine, open } = homeMatches([[minha, pegavel], [cheia, desafio, minha]], { userId: 'ana', serverIds: ['cla'], manages: ['cla'] }, NOW)
    expect(mine.map((m) => m.id)).toEqual(['a'])
    expect(open.map((m) => m.id).sort()).toEqual(['b', 'd'])
  })

  it('deixa de fora as encerradas e as que já começaram', () => {
    const fechada = vagas({ id: 'x', status: 'ended', created_by: 'zeca', seats: [seat('a', 0, 'zeca'), seat('a', 1)] })
    const comecou = vagas({ id: 'y', starts_at: '2026-12-18T14:00:00', created_by: 'zeca', seats: [seat('a', 0, 'zeca'), seat('a', 1)] })
    expect(homeMatches([[fechada, comecou]], { userId: 'ana', serverIds: [] }, NOW).open).toEqual([])
  })
})
