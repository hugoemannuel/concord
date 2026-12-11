import { describe, expect, it, vi } from 'vitest'

vi.mock('../../../shared/api/client', () => ({ request: vi.fn() }))

import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router-dom'
import { request } from '../../../shared/api/client'
import CreditosRetorno from './CreditosRetorno'

const page = (url: string): string =>
  renderToStaticMarkup(
    <MemoryRouter initialEntries={[url]}>
      <CreditosRetorno />
    </MemoryRouter>
  )

const RECEIVED = 'Pagamento recebido. Pode voltar para a Salinha.'
const CANCELED = 'Pagamento cancelado. Nada foi cobrado.'

describe('CreditosRetorno', () => {
  it('volta do pagamento com a recarga', () => {
    const html = page('/creditos/retorno?recarga=r1')
    expect(html).toContain(RECEIVED)
    expect(html).not.toContain(CANCELED)
  })

  it('pagamento cancelado', () => {
    const html = page('/creditos/retorno?cancelada=1')
    expect(html).toContain(CANCELED)
    expect(html).not.toContain(RECEIVED)
  })

  it('sem parâmetro, o texto de recebido', () => {
    expect(page('/creditos/retorno')).toContain(RECEIVED)
  })

  it('não consulta o servidor: quem confirma o saldo é ele, não esta página', () => {
    page('/creditos/retorno?recarga=r1')
    expect(request).not.toHaveBeenCalled()
  })
})
