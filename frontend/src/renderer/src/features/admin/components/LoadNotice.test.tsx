import { describe, expect, it } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { ApiError } from '../../../shared/api/client'
import { DetailFailure } from './LoadNotice'

const render = (error: unknown): string =>
  renderToStaticMarkup(
    <DetailFailure error={error} notFound="Conta não encontrada." onRetry={() => {}} />
  )

describe('DetailFailure', () => {
  it('404: diz que não existe, sem "Tentar de novo"', () => {
    const html = render(new ApiError(404, 'não encontrado'))
    expect(html).toContain('Conta não encontrada.')
    expect(html).not.toContain('Tentar de novo')
  })
  it('outro erro: não deu para carregar, com "Tentar de novo"', () => {
    const html = render(new ApiError(500, 'x'))
    expect(html).toContain('Não foi possível carregar.')
    expect(html).toContain('Tentar de novo')
  })
})
