import { describe, expect, it } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import type { Connection } from '../api/connections'
import ConnectionList from './ConnectionList'
import { McpPluginCardView } from './McpPluginCard'
import SetupGuide from './SetupGuide'

const NOW = Date.parse('2026-12-23T13:00:00Z')
const claude: Connection = {
  id: 'c1',
  client_name: 'Claude',
  client_host: 'claude.ai',
  scopes: ['perfil.ler', 'mensagens.ler'],
  created_at: '2026-12-20T10:00:00Z',
  last_used_at: '2026-12-23T10:00:00Z'
}

const list = (connections: Connection[]): string =>
  renderToStaticMarkup(
    <ConnectionList connections={connections} now={NOW} onDisconnect={async () => {}} />
  )

const card = (status: 'loading' | 'ready' | 'error'): string =>
  renderToStaticMarkup(
    <McpPluginCardView
      status={status}
      mcpUrl="https://app/mcp"
      connections={[]}
      now={NOW}
      onRetry={() => {}}
      onDisconnect={async () => {}}
    />
  )

describe('IAs ligadas', () => {
  it('nome, domínio, o que pode fazer, último uso e desligar', () => {
    const html = list([claude])
    expect(html).toContain('Claude')
    expect(html).toContain('claude.ai')
    expect(html).toContain('Ver perfil, ler mensagens')
    expect(html).toContain('Usada há 3 h')
    expect(html).toContain('aria-label="Desligar Claude"')
  })

  it('sem domínio conferido, diz isso', () => {
    expect(list([{ ...claude, client_host: '' }])).toContain('Endereço não conferido')
  })

  it('o nome que o programa deu é só texto', () => {
    expect(list([{ ...claude, client_name: '<b>x</b>' }])).toContain('&lt;b&gt;x&lt;/b&gt;')
  })

  it('vazio', () => {
    expect(list([])).toContain('Nenhuma IA ligada ainda.')
  })
})

describe('cartão do plugin', () => {
  it('pronto: endereço, passo a passo, IAs ligadas e a dica de segurança', () => {
    const html = card('ready')
    expect(html).toContain('https://app/mcp')
    expect(html).toContain('role="tablist"')
    expect(html).toContain('IAs ligadas')
    expect(html).toContain('A IA pode ler o que outras pessoas escreveram')
  })

  it('carregando e erro com tentar de novo', () => {
    expect(card('loading')).toContain('Carregando…')
    expect(card('loading')).not.toContain('role="tablist"')
    const failed = card('error')
    expect(failed).toContain('Tentar de novo')
    expect(failed).toMatch(/role="alert"/)
  })
})

describe('SetupGuide', () => {
  it('abre no Claude, com o painel ligado à aba', () => {
    const html = renderToStaticMarkup(<SetupGuide mcpUrl="https://app/mcp" />)
    expect(html).toMatch(/aria-selected="true"[^>]*>Claude</)
    expect(html).toContain('role="tabpanel"')
    expect(html).toContain('https://claude.ai/customize/connectors')
  })
})
