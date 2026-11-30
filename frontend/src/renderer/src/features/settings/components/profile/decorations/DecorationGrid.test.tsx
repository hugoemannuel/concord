import { describe, expect, it, vi } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'

vi.mock('../../../../../shared/lib/config', () => ({ API_BASE_URL: 'http://host/api' }))

import DecorationGrid from './DecorationGrid'

const noop = (): void => {}

describe('DecorationGrid', () => {
  it('renderiza busca, chips de categoria, card "Nenhum" e todas as 206 molduras paradas em repouso', () => {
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
    expect(html).toContain('Todas')
    expect(html).toContain('Animadas')
    expect(html).toContain('Lendas dos Animes')
    expect(html).toContain('Cultura Japonesa')
    expect(html).toContain('Nenhum')
    expect(html).not.toContain('Usar padrão do perfil')
    expect(html).toContain('aria-label="Fumaça Neon" aria-pressed="true"')
    // Até o item selecionado e os não selecionados ficam parados (/static) em repouso na grade
    expect(html).toContain('/api/decorations/a_fumaca_neon/static?v=1')
    expect(html).not.toContain('/api/decorations/a_fumaca_neon?v=1"')
    expect(html).toContain('/api/decorations/a_portal_galactico/static?v=1')
    expect(html).not.toContain('/api/decorations/a_portal_galactico?v=1"')
  })

  it('filtra por busca, por categoria e exibe "Usar padrão do perfil" no modo servidor', () => {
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
    expect(html).toContain('Usar padrão do perfil')
    expect(html).toContain('aria-label="Chapéu de Palha"')
    expect(html).not.toContain('aria-label="Fumaça Neon"')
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
