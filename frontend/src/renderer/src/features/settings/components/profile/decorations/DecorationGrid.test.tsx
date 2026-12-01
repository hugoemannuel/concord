import { describe, expect, it, vi } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'

vi.mock('../../../../../shared/lib/config', () => ({ API_BASE_URL: 'http://host/api' }))

import DecorationGrid from './DecorationGrid'

const noop = (): void => {}

describe('DecorationGrid', () => {
  it('renderiza busca, dropdown de categoria sempre visível (sem cards de categoria), card "Nenhum" e molduras paradas em repouso', () => {
    const html = renderToStaticMarkup(
      <DecorationGrid
        selectedId="fumaca_neon"
        allowInherit={false}
        query=""
        filter="all"
        onQueryChange={noop}
        onFilterChange={noop}
        onSelect={noop}
      />
    )
    expect(html).toContain('placeholder="Buscar moldura..."')
    expect(html).toContain('<select')
    expect(html).toContain('Todas as categorias')
    expect(html).toContain('Animadas')
    expect(html).toContain('Lendas dos Animes')
    expect(html).toContain('Cultura Japonesa')
    expect(html).not.toContain('role="tablist"')
    expect(html).toContain('Nenhum')
    expect(html).not.toContain('Usar padrão do perfil')
    expect(html).toContain('aria-label="Fumaça Neon" aria-pressed="true"')
    // Até o item selecionado e os não selecionados ficam parados (/static) em repouso na grade
    expect(html).toContain('/api/decorations/a_fumaca_neon/static?v=2')
    expect(html).not.toContain('/api/decorations/a_fumaca_neon?v=2"')
    expect(html).toContain('/api/decorations/a_portal_galactico/static?v=2')
    expect(html).not.toContain('/api/decorations/a_portal_galactico?v=2"')
  })

  it('filtra por busca, mantém o dropdown sem botão de voltar e exibe "Usar padrão do perfil" no modo servidor', () => {
    const html = renderToStaticMarkup(
      <DecorationGrid
        selectedId={null}
        allowInherit
        query="chapeu"
        filter="lendas_anime"
        onQueryChange={noop}
        onFilterChange={noop}
        onSelect={noop}
      />
    )
    expect(html).toContain('<select')
    expect(html).toContain('selected=""')
    expect(html).toContain('Usar padrão do perfil')
    expect(html).toContain('aria-label="Chapéu de Palha"')
    expect(html).not.toContain('aria-label="Fumaça Neon"')
    expect(html).not.toContain('role="tablist"')
  })

  it('mantém o dropdown visível ao selecionar uma categoria sem o card de voltar', () => {
    const html = renderToStaticMarkup(
      <DecorationGrid
        selectedId={null}
        allowInherit={false}
        query=""
        filter="animated"
        onQueryChange={noop}
        onFilterChange={noop}
        onSelect={noop}
      />
    )
    expect(html).toContain('<select')
    expect(html).toContain('167 molduras')
    expect(html).not.toContain('<button type="button" class="inline-flex')
    expect(html).not.toContain('role="tablist"')
  })

  it('exibe mensagem vazia quando nenhuma moldura combina com a busca', () => {
    const html = renderToStaticMarkup(
      <DecorationGrid
        selectedId={null}
        allowInherit={false}
        query="zzzznaoexiste"
        filter="all"
        onQueryChange={noop}
        onFilterChange={noop}
        onSelect={noop}
      />
    )
    expect(html).toContain('Nenhuma moldura encontrada')
  })
})
