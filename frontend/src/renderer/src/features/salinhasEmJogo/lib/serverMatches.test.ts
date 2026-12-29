import { describe, expect, it } from 'vitest'
import { duelo, vagas } from './fixtures.test-utils'
import { filterServerMatchesByGame, SERVER_SECTION_LIMIT, serverMatchRows } from './serverMatches'

const NOW = new Date('2026-12-18T15:00:00')

describe('serverMatchRows', () => {
  it('descreve cada partida do ponto de vista do servidor aberto', () => {
    const rows = serverMatchRows([[vagas()], [duelo(true, { id: 'd1' }), vagas()]], 'cla', NOW)
    expect(rows).toEqual([
      { id: 'm1', title: 'Valorant · vagas', sub: 'Toca, 2 vagas, Hoje, 21:00', tag: null },
      { id: 'd1', title: 'Valorant · desafio', sub: 'contra Toca, Hoje, 21:00', tag: 'ACEITO' }
    ])
    expect(serverMatchRows([[vagas()]], 'toca', NOW)[0].sub).toBe('deste servidor, Hoje, 21:00')
    expect(serverMatchRows([[duelo(false, { id: 'd2' })]], 'cla', NOW)[0].sub).toBe(
      'Toca desafia, Hoje, 21:00'
    )
  })

  describe('filterServerMatchesByGame', () => {
    it('filtra sem diferenciar maiúsculas e oculta partidas encerradas', () => {
      expect(
        filterServerMatchesByGame(
          [
            vagas({ game: 'Valorant' }),
            vagas({ id: 'm2', game: 'CS2' }),
            vagas({ id: 'm3', game: 'Valorant', status: 'cancelled' })
          ],
          '  valORant '
        )
      ).toHaveLength(1)
      expect(filterServerMatchesByGame([vagas()], '')).toHaveLength(1)
    })
  })

  it('ordena pelo horário e para no limite', () => {
    const many = Array.from({ length: 6 }, (_, i) =>
      vagas({ id: `m${i}`, starts_at: `2026-12-18T2${5 - i}:00:00` })
    )
    const rows = serverMatchRows([many], 'toca', NOW)
    expect(rows).toHaveLength(SERVER_SECTION_LIMIT)
    expect(rows[0].id).toBe('m5')
  })
})
