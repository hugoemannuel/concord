import { describe, expect, it } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { pageLoaded, startSearch, type Paged } from '../lib/paging'
import { PagedResults } from './PagedResults'

type Row = { id: string }
const render = (list: Paged<Row>): string =>
  renderToStaticMarkup(
    <PagedResults list={list} empty="Nada aqui." onRetry={() => {}} onMore={() => {}}>
      <p>lista</p>
    </PagedResults>
  )

describe('PagedResults', () => {
  it('carregando, erro e vazia', () => {
    expect(render(startSearch(''))).toContain('Carregando…')
    expect(render({ ...startSearch<Row>(''), status: 'error' })).toContain('Tentar de novo')
    expect(render(pageLoaded(startSearch<Row>(''), '', 1, [], false))).toContain('Nada aqui.')
  })
  it('a lista e o "Carregar mais" só quando há mais', () => {
    const more = render(pageLoaded(startSearch<Row>(''), '', 1, [{ id: 'a' }], true))
    expect(more).toContain('<p>lista</p>')
    expect(more).toContain('Carregar mais')
    expect(render(pageLoaded(startSearch<Row>(''), '', 1, [{ id: 'a' }], false))).not.toContain(
      'Carregar mais'
    )
  })
})
