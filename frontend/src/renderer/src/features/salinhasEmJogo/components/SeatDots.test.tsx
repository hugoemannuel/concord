import { describe, expect, it } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import SeatDots from './SeatDots'

describe('SeatDots', () => {
  it('conta os lugares preenchidos (nome e "já temos") e desenha a vaga tracejada', () => {
    const html = renderToStaticMarkup(
      <SeatDots
        seats={[
          { side: 'a', position: 0, user_id: 'ana', display_name: 'Ana', placeholder: false },
          { side: 'a', position: 1, user_id: null, placeholder: true },
          { side: 'a', position: 2, user_id: null, placeholder: false }
        ]}
      />
    )
    expect(html).toContain('2 de 3 lugares preenchidos')
    expect(html).toContain('border-dashed')
    expect(html).toContain('bg-fg/20')
  })
})
