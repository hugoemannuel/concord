import { describe, expect, it } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { ScrollTable } from './ScrollTable'

describe('ScrollTable', () => {
  it('permite quebrar cabeçalhos longos sem espremer as células nem cortar colunas', () => {
    const html = renderToStaticMarkup(
      <ScrollTable label="Lives recentes" head={['Quem', 'Decod. no processador', 'Sistema']}>
        <tr>
          <td>ana</td>
          <td>0%</td>
          <td>Android 15</td>
        </tr>
      </ScrollTable>
    )
    expect(html).toContain('role="region"')
    expect(html).toContain('aria-label="Lives recentes"')
    expect(html).toContain('tabindex="0"')
    // Sem min-w-max: cabeçalhos com várias palavras podem quebrar em duas linhas
    // enquanto o conteúdo das células continua numa linha só e rola no estreito.
    expect(html).not.toContain('min-w-max')
    expect(html).toMatch(/<table[^>]*whitespace-nowrap/)
    expect(html).toMatch(/<thead[^>]*md:whitespace-normal/)
    expect(html).toMatch(/<thead[^>]*text-muted/)
    expect(html).toMatch(/<tbody[^>]*text-normal/)
    expect(html).not.toContain('text-gray-')
  })

  it('mantém o cabeçalho fixo no topo quando a tabela tem altura máxima', () => {
    const html = renderToStaticMarkup(
      <ScrollTable head={['Nome']} className="max-h-80">
        <tr>
          <td>item</td>
        </tr>
      </ScrollTable>
    )
    expect(html).toContain('max-h-80')
    expect(html).toMatch(/<thead[^>]*sticky[^>]*top-0[^>]*bg-surface/)
    expect(html).not.toContain('role="region"')
  })
})
