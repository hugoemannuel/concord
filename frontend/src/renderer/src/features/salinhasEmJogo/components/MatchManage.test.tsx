import { describe, expect, it, vi } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { duelo, noActions, seat, vagas } from '../lib/fixtures.test-utils'
import MatchManage from './MatchManage'

vi.mock('../../friends/components/ConfirmModal', () => ({ default: () => null }))

const html = (me: string | null, match = vagas({ seats: [seat('a', 0, 'ana'), seat('a', 1, 'caio')] })): string =>
  renderToStaticMarkup(<MatchManage match={match} me={me} actions={noActions()} />)

describe('MatchManage', () => {
  it('o botão certo para cada um', () => {
    expect(html('ana')).toContain('Cancelar partida')
    expect(html('caio')).toContain('Sair da partida')
    expect(html('bia', duelo(true))).toContain('Desfazer aceite')
  })

  it('quem não está na partida não vê nada', () => {
    expect(html('zeca')).toBe('')
  })
})
