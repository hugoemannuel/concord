import { describe, expect, it, vi } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { duelo, noActions, seat, vagas } from '../lib/fixtures.test-utils'
import MatchManage from './MatchManage'

vi.mock('../../friends/components/ConfirmModal', () => ({ default: () => null }))

const html = (me: string | null, match = vagas({ seats: [seat('a', 0, 'ana'), seat('a', 1, 'caio')] }), manages: string[] = []): string =>
  renderToStaticMarkup(<MatchManage match={match} viewer={{ userId: me, serverIds: manages, manages }} actions={noActions()} />)

describe('MatchManage', () => {
  it('o botão certo para cada um', () => {
    expect(html('ana')).toContain('Remover partida')
    expect(html('caio')).toContain('Sair do time')
    expect(html('bia', duelo(true))).toContain('Desfazer aceite')
  })

  it('quem gerencia o servidor da partida remove', () => {
    expect(html('mod', undefined, ['toca'])).toContain('Remover partida')
  })

  it('quem não está na partida não vê nada', () => {
    expect(html('zeca')).toBe('')
  })
})
