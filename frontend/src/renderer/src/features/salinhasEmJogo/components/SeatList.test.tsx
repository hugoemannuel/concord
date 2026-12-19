import { describe, expect, it } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { seat } from '../lib/fixtures.test-utils'
import SeatList from './SeatList'

describe('SeatList', () => {
  const html = renderToStaticMarkup(
    <SeatList seats={[seat('a', 0, 'ana'), seat('a', 1, 'bia'), seat('a', 2, null, true), seat('a', 3)]} me="bia" />
  )

  it('nome de quem pegou, "(você)" no próprio lugar, "já temos" e vaga livre', () => {
    expect(html).toContain('ANA')
    expect(html).toContain('BIA (você)')
    expect(html).toContain('Já está na call')
    expect(html).toContain('Vaga livre')
  })

  it('destaca só a linha de quem vê', () => {
    expect(html.match(/bg-fg\/15/g)).toHaveLength(1)
  })

  it('sem nome, cai em Jogador / Você', () => {
    const anon = renderToStaticMarkup(
      <SeatList seats={[{ side: 'a', position: 0, user_id: 'x', placeholder: false }, { side: 'a', position: 1, user_id: 'me', placeholder: false }]} me="me" />
    )
    expect(anon).toContain('Jogador')
    expect(anon).toContain('Você (você)')
  })
})
