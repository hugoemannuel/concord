import { describe, expect, it } from 'vitest'
import { cardMenuGroups, moveTarget } from './cardMenu'

const labels = (groups: ReturnType<typeof cardMenuGroups>): string[][] =>
  groups.map((g) => g.map((i) => i.label))

describe('cardMenuGroups', () => {
  it('time tech: mover para as outras colunas, depois arquivar e excluir', () => {
    const groups = cardMenuGroups({
      status: 'done',
      isTech: true,
      canArchive: true,
      canDelete: true
    })
    expect(labels(groups)).toEqual([
      ['Mover para Proposto pro time tech', 'Mover para Em desenvolvimento', 'Mover para Recusada'],
      ['Arquivar', 'Excluir proposta']
    ])
    expect(groups[1][1].danger).toBe(true)
  })

  it('autor fora do time: só excluir', () => {
    const groups = cardMenuGroups({
      status: 'voting',
      isTech: false,
      canArchive: false,
      canDelete: true
    })
    expect(labels(groups)).toEqual([['Excluir proposta']])
  })

  it('sem nada para fazer: sem grupos (o "…" some)', () => {
    expect(
      cardMenuGroups({ status: 'voting', isTech: false, canArchive: false, canDelete: false })
    ).toEqual([])
  })
})

describe('moveTarget', () => {
  it('lê a coluna da ação de mover; outras ações não são movimento', () => {
    expect(moveTarget('move:in_progress')).toBe('in_progress')
    expect(moveTarget('archive')).toBeNull()
    expect(moveTarget('delete')).toBeNull()
  })
})
