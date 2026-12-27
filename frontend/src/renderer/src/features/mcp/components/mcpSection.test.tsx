import { describe, expect, it } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import type { Connection } from '../api/connections'
import { askPhrase } from '../lib/askPhrase'
import ConnectionList from './ConnectionList'
import { McpSectionView } from './McpSection'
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

const section = (status: 'loading' | 'ready' | 'error', connections: Connection[] = []): string =>
  renderToStaticMarkup(
    <McpSectionView
      status={status}
      mcpUrl="https://app/mcp"
      connections={connections}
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
})

describe('Configurações → IA (MCP)', () => {
  it('a frase pronta vem primeiro; o passo a passo fica fechado', () => {
    const html = section('ready')
    expect(html).toContain(askPhrase('https://app/mcp'))
    expect(html).toContain('Copiar frase')
    expect(html.indexOf('Copiar frase')).toBeLessThan(html.indexOf('<details'))
    expect(html).not.toMatch(/<details[^>]* open/)
    expect(html.indexOf('<details')).toBeLessThan(html.indexOf('role="tablist"'))
    expect(html).toContain('Confira antes de deixar a IA')
  })

  it('só fala das IAs ligadas quando tem alguma', () => {
    expect(section('ready')).not.toContain('IAs ligadas')
    const html = section('ready', [claude])
    expect(html).toContain('IAs ligadas')
    expect(html).toContain('aria-label="Desligar Claude"')
  })

  it('carregando e erro com tentar de novo', () => {
    expect(section('loading')).toContain('Carregando…')
    expect(section('loading')).not.toContain('Copiar frase')
    const failed = section('error')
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
