import { describe, expect, it } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import type { Palpite } from '../api/palpites'
import PalpiteManageBar, { ChooseWinner } from './PalpiteManageBar'

const palpite: Palpite = {
  id: 'p1',
  call_id: 'c1',
  sharer_id: 'mugis',
  opener_id: 'ana',
  question: 'Mugis ganha essa?',
  option_a: 'Ganha',
  option_b: 'Perde',
  mode: 'manual',
  status: 'locked',
  winner: '',
  closes_at: '2026-12-03T12:03:00Z',
  created_at: '2026-12-03T12:00:00Z',
  total_a: 0,
  total_b: 0,
  count_a: 0,
  count_b: 0,
  auto: null,
  my: null
}

const noop = (): void => {}

describe('PalpiteManageBar', () => {
  it('sem nada para fazer, não aparece', () => {
    const html = renderToStaticMarkup(
      <PalpiteManageBar
        palpite={palpite}
        actions={{ lock: false, resolve: false, cancel: false, cancelRequest: false }}
        busy={false}
        onLock={noop}
        onResolve={noop}
        onCancel={noop}
      />
    )
    expect(html).toBe('')
  })

  it('"Qual opção ganhou?": as duas opções e o voltar', () => {
    const html = renderToStaticMarkup(
      <ChooseWinner palpite={palpite} busy={false} onResolve={noop} onBack={noop} />
    )
    expect(html).toContain('aria-label="Qual opção ganhou?"')
    expect(html).toContain('Ganha')
    expect(html).toContain('Perde')
    expect(html).toContain('Voltar')
  })
})
